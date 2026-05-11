
-- Estensione del trigger di rilevamento installazione consumabili
-- Gestisce: toner (4 colori + black_2), waste, drum, fusori
-- Match preciso via consumable_spec_id e snmp_codes con fallback colore

CREATE OR REPLACE FUNCTION public.auto_detect_toner_installed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_prev_record RECORD;
  v_supply RECORD;
  v_prev_level int;
  v_new_level int;
  v_delivery_id uuid;
  v_color text;
  v_supply_type text;
  v_is_install boolean;
  v_part_numbers text[];
  v_matched_count int;
  v_payload jsonb;

  -- Definizione consumabili da monitorare: (codice_colore, supply_type, prev_col, new_col, semantica)
  -- semantica: 'normal' = ≤40% → ≥85% installato | 'waste_inverted' = ≥85% piena → ≤15% svuotata
  v_supplies CONSTANT jsonb := '[
    {"key":"black",        "type":"toner",       "semantic":"normal"},
    {"key":"cyan",         "type":"toner",       "semantic":"normal"},
    {"key":"magenta",      "type":"toner",       "semantic":"normal"},
    {"key":"yellow",       "type":"toner",       "semantic":"normal"},
    {"key":"black_2",      "type":"toner",       "semantic":"normal"},
    {"key":"drum_black",   "type":"drum",        "semantic":"normal"},
    {"key":"drum_cyan",    "type":"drum",        "semantic":"normal"},
    {"key":"drum_magenta", "type":"drum",        "semantic":"normal"},
    {"key":"drum_yellow",  "type":"drum",        "semantic":"normal"},
    {"key":"waste",        "type":"waste",       "semantic":"waste_inverted"}
  ]'::jsonb;
BEGIN
  -- Recupera la lettura precedente per lo stesso device
  SELECT toner_black, toner_cyan, toner_magenta, toner_yellow,
         toner_black_2, drum_black, drum_cyan, drum_magenta, drum_yellow,
         waste_toner
  INTO v_prev_record
  FROM agent_readings_history
  WHERE serial_number = NEW.serial_number
    AND agent_instance_id = NEW.agent_instance_id
    AND id != NEW.id
    AND reading_at < NEW.reading_at
  ORDER BY reading_at DESC
  LIMIT 1;

  IF v_prev_record IS NULL THEN
    RETURN NEW;
  END IF;

  -- Itera su tutti i tipi di consumabile
  FOR v_supply IN SELECT * FROM jsonb_to_recordset(v_supplies) AS x(key text, type text, semantic text) LOOP

    -- Recupera livelli prev/new dal record
    CASE v_supply.key
      WHEN 'black'        THEN v_prev_level := v_prev_record.toner_black;    v_new_level := NEW.toner_black;
      WHEN 'cyan'         THEN v_prev_level := v_prev_record.toner_cyan;     v_new_level := NEW.toner_cyan;
      WHEN 'magenta'      THEN v_prev_level := v_prev_record.toner_magenta;  v_new_level := NEW.toner_magenta;
      WHEN 'yellow'       THEN v_prev_level := v_prev_record.toner_yellow;   v_new_level := NEW.toner_yellow;
      WHEN 'black_2'      THEN v_prev_level := v_prev_record.toner_black_2;  v_new_level := NEW.toner_black_2;
      WHEN 'drum_black'   THEN v_prev_level := v_prev_record.drum_black;     v_new_level := NEW.drum_black;
      WHEN 'drum_cyan'    THEN v_prev_level := v_prev_record.drum_cyan;      v_new_level := NEW.drum_cyan;
      WHEN 'drum_magenta' THEN v_prev_level := v_prev_record.drum_magenta;   v_new_level := NEW.drum_magenta;
      WHEN 'drum_yellow'  THEN v_prev_level := v_prev_record.drum_yellow;    v_new_level := NEW.drum_yellow;
      WHEN 'waste'        THEN v_prev_level := v_prev_record.waste_toner;    v_new_level := NEW.waste_toner;
    END CASE;

    IF v_prev_level IS NULL OR v_new_level IS NULL THEN
      CONTINUE;
    END IF;

    -- Determina se è avvenuta installazione/sostituzione
    -- Soglia abbassata: ≤40% → ≥85% per catturare sostituzioni preventive
    -- Per la vaschetta: doppia semantica (Epson invertita ≤10→≥96 oppure standard ≥85→≤15)
    IF v_supply.semantic = 'normal' THEN
      v_is_install := (v_prev_level <= 40 AND v_new_level >= 85);
    ELSIF v_supply.semantic = 'waste_inverted' THEN
      -- Vaschetta standard: era piena (≥85%) ora svuotata (≤15%)
      -- Vaschetta Epson (capacità residua): era esaurita (≤10%) ora ripristinata (≥96%)
      v_is_install := (v_prev_level >= 85 AND v_new_level <= 15)
                   OR (v_prev_level <= 10 AND v_new_level >= 96);
    ELSE
      v_is_install := false;
    END IF;

    IF NOT v_is_install THEN
      CONTINUE;
    END IF;

    v_supply_type := v_supply.type;

    -- Estrai il colore puro per il match testuale
    v_color := CASE
      WHEN v_supply.key IN ('black','black_2','drum_black') THEN 'black'
      WHEN v_supply.key IN ('cyan','drum_cyan')             THEN 'cyan'
      WHEN v_supply.key IN ('magenta','drum_magenta')       THEN 'magenta'
      WHEN v_supply.key IN ('yellow','drum_yellow')         THEN 'yellow'
      ELSE NULL
    END;

    v_delivery_id := NULL;

    -- PRIORITÀ 1: Match esatto via consumable_spec_id già presente sulla consegna
    -- (qui non sappiamo l'ID specifico della spec consumata, quindi cerchiamo prima
    --  via snmp_codes/part_number associato a una consegna pending del tipo giusto)

    -- PRIORITÀ 2: Match via consumable_specifications.snmp_codes
    -- Recupera tutti i part_number/snmp_codes compatibili con questo device per il tipo+colore
    SELECT array_agg(DISTINCT cs.part_number) INTO v_part_numbers
    FROM consumable_specifications cs
    WHERE cs.company_id = NEW.company_id
      AND cs.is_active = true
      AND cs.consumable_type = v_supply_type
      AND (v_color IS NULL OR cs.color ILIKE v_color OR cs.color IS NULL);

    IF v_part_numbers IS NOT NULL AND array_length(v_part_numbers, 1) > 0 THEN
      SELECT id INTO v_delivery_id
      FROM agent_supply_deliveries asd
      WHERE asd.serial_number = NEW.serial_number
        AND asd.company_id = NEW.company_id
        AND asd.toner_installed = false
        AND asd.status IN ('pending', 'in_transit', 'delivered')
        AND asd.supply_type = v_supply_type
        AND EXISTS (
          SELECT 1 FROM consumable_specifications cs2
          WHERE cs2.id = asd.consumable_spec_id
            AND cs2.part_number = ANY(v_part_numbers)
        )
      ORDER BY asd.created_at ASC
      LIMIT 1;
    END IF;

    -- PRIORITÀ 3: Fallback colore via ILIKE su supply_name/supply_type
    IF v_delivery_id IS NULL AND v_color IS NOT NULL THEN
      SELECT id INTO v_delivery_id
      FROM agent_supply_deliveries
      WHERE serial_number = NEW.serial_number
        AND company_id = NEW.company_id
        AND toner_installed = false
        AND status IN ('pending', 'in_transit', 'delivered')
        AND supply_type = v_supply_type
        AND (
          supply_name ILIKE '%' || v_color || '%'
          OR (v_color = 'black'   AND (supply_name ILIKE '%nero%'   OR supply_name ILIKE '%bk%'))
          OR (v_color = 'cyan'    AND (supply_name ILIKE '%ciano%'  OR supply_name ILIKE '%cy%'))
          OR (v_color = 'magenta' AND (supply_name ILIKE '%mg%'))
          OR (v_color = 'yellow'  AND (supply_name ILIKE '%giallo%' OR supply_name ILIKE '%yl%'))
        )
      ORDER BY created_at ASC
      LIMIT 1;
    END IF;

    -- PRIORITÀ 4 (ultimo fallback): Più vecchia consegna pending dello stesso tipo
    IF v_delivery_id IS NULL THEN
      SELECT id INTO v_delivery_id
      FROM agent_supply_deliveries
      WHERE serial_number = NEW.serial_number
        AND company_id = NEW.company_id
        AND toner_installed = false
        AND supply_type = v_supply_type
        AND status IN ('pending', 'in_transit', 'delivered')
      ORDER BY created_at ASC
      LIMIT 1;
    END IF;

    -- Se trovata una consegna, marcala come installata
    IF v_delivery_id IS NOT NULL THEN
      UPDATE agent_supply_deliveries
      SET toner_installed = true,
          installed_at = now(),
          status = 'delivered',
          delivered_date = COALESCE(delivered_date, CURRENT_DATE),
          updated_at = now()
      WHERE id = v_delivery_id;

      -- Notifica via pg_net (best-effort, non blocca)
      BEGIN
        v_payload := jsonb_build_object(
          'delivery_id', v_delivery_id,
          'serial_number', NEW.serial_number,
          'company_id', NEW.company_id,
          'supply_key', v_supply.key,
          'supply_type', v_supply_type,
          'color', v_color,
          'level_before', v_prev_level,
          'level_after', v_new_level,
          'detected_at', now()
        );

        PERFORM net.http_post(
          url := 'https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/send-installation-detected-email',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM'
          ),
          body := v_payload
        );
      EXCEPTION WHEN OTHERS THEN
        -- pg_net non disponibile o errore: ignora silenziosamente
        RAISE NOTICE 'Notifica email skipped: %', SQLERRM;
      END;
    END IF;

  END LOOP;

  RETURN NEW;
END;
$function$;

-- Assicura che pg_net sia disponibile per la notifica HTTP
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

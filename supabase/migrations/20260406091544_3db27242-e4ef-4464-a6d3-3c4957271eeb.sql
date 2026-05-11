
CREATE OR REPLACE FUNCTION public.auto_detect_toner_installed()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_record RECORD;
  v_color text;
  v_prev_level int;
  v_new_level int;
  v_delivery_id uuid;
BEGIN
  SELECT toner_black, toner_cyan, toner_magenta, toner_yellow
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

  FOREACH v_color IN ARRAY ARRAY['black', 'cyan', 'magenta', 'yellow'] LOOP
    CASE v_color
      WHEN 'black' THEN v_prev_level := v_prev_record.toner_black; v_new_level := NEW.toner_black;
      WHEN 'cyan' THEN v_prev_level := v_prev_record.toner_cyan; v_new_level := NEW.toner_cyan;
      WHEN 'magenta' THEN v_prev_level := v_prev_record.toner_magenta; v_new_level := NEW.toner_magenta;
      WHEN 'yellow' THEN v_prev_level := v_prev_record.toner_yellow; v_new_level := NEW.toner_yellow;
    END CASE;

    IF v_prev_level IS NULL OR v_new_level IS NULL THEN
      CONTINUE;
    END IF;

    IF v_prev_level <= 15 AND v_new_level >= 96 THEN
      -- Try color-specific match first
      UPDATE agent_supply_deliveries
      SET toner_installed = true,
          installed_at = now(),
          status = 'delivered',
          delivered_date = COALESCE(delivered_date, CURRENT_DATE),
          updated_at = now()
      WHERE serial_number = NEW.serial_number
        AND company_id = NEW.company_id
        AND toner_installed = false
        AND status IN ('pending', 'in_transit', 'delivered')
        AND (
          supply_name ILIKE '%' || v_color || '%'
          OR supply_type ILIKE '%' || v_color || '%'
          OR (v_color = 'black' AND (supply_name ILIKE '%nero%' OR supply_type ILIKE '%nero%'))
          OR (v_color = 'cyan' AND (supply_name ILIKE '%ciano%'))
          OR (v_color = 'yellow' AND (supply_name ILIKE '%giallo%'))
        );

      -- Fallback: mark oldest pending generic toner delivery
      IF NOT FOUND THEN
        SELECT id INTO v_delivery_id
        FROM agent_supply_deliveries
        WHERE serial_number = NEW.serial_number
          AND company_id = NEW.company_id
          AND toner_installed = false
          AND supply_type = 'toner'
          AND status IN ('pending', 'in_transit', 'delivered')
        ORDER BY created_at ASC
        LIMIT 1;

        IF v_delivery_id IS NOT NULL THEN
          UPDATE agent_supply_deliveries
          SET toner_installed = true,
              installed_at = now(),
              status = 'delivered',
              delivered_date = COALESCE(delivered_date, CURRENT_DATE),
              updated_at = now()
          WHERE id = v_delivery_id;
        END IF;
      END IF;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_detect_toner_installed
AFTER INSERT ON public.agent_readings_history
FOR EACH ROW
EXECUTE FUNCTION public.auto_detect_toner_installed();

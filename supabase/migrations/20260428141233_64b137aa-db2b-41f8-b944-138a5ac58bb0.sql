CREATE OR REPLACE FUNCTION public.resolve_printer_qr_public(p_short_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_label public.printer_qr_labels;
  v_machine RECORD;
  v_machine_loaded boolean := false;
  v_client RECORD;
  v_location RECORD;
  v_phone text;
  v_machine_json jsonb := NULL;
  v_client_json jsonb := NULL;
  v_location_json jsonb := NULL;
  v_mps RECORD;
  v_agent RECORD;
  v_live_json jsonb := NULL;
  v_live_source text := NULL;
  v_effective_location_id uuid;
  v_effective_client_id uuid;
BEGIN
  SELECT * INTO v_label FROM public.printer_qr_labels WHERE short_code = upper(p_short_code) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false, 'reason', 'not_found');
  END IF;
  IF v_label.status = 'disattivo' THEN
    RETURN jsonb_build_object('found', false, 'reason', 'inactive', 'short_code', v_label.short_code);
  END IF;

  IF v_label.machine_id IS NOT NULL THEN
    SELECT id, brand, model, serial_number, machine_type,
           current_counter_bw, current_counter_color, has_color_counter,
           client_id, client_location_id
      INTO v_machine FROM public.machines WHERE id = v_label.machine_id;
    IF FOUND THEN
      v_machine_loaded := true;
      v_machine_json := jsonb_build_object(
        'id', v_machine.id,
        'brand', v_machine.brand,
        'model', v_machine.model,
        'serial', v_machine.serial_number,
        'type', v_machine.machine_type,
        'counter_bw', v_machine.current_counter_bw,
        'counter_color', v_machine.current_counter_color,
        'has_color_counter', v_machine.has_color_counter
      );

      SELECT counter_mono, counter_color, toner_black, toner_black_2, toner_cyan, toner_magenta, toner_yellow,
             drum_black, drum_cyan, drum_magenta, drum_yellow, waste_toner,
             fuser_unit, transfer_belt, maintenance_kit_black,
             device_status, device_status_description, panel_message, last_error_message,
             last_update, is_offline
        INTO v_mps
        FROM public.mps_device_cache
       WHERE machine_id = v_machine.id
          OR (serial_number IS NOT NULL AND v_machine.serial_number IS NOT NULL
              AND upper(serial_number) = upper(v_machine.serial_number))
       ORDER BY last_update DESC NULLS LAST
       LIMIT 1;
      IF FOUND THEN
        v_live_source := 'mps';
        v_live_json := jsonb_strip_nulls(jsonb_build_object(
          'source', 'mps',
          'last_update', v_mps.last_update,
          'is_offline', v_mps.is_offline,
          'counter_mono', v_mps.counter_mono,
          'counter_color', v_mps.counter_color,
          'toner_black', v_mps.toner_black,
          'toner_black_2', v_mps.toner_black_2,
          'toner_cyan', v_mps.toner_cyan,
          'toner_magenta', v_mps.toner_magenta,
          'toner_yellow', v_mps.toner_yellow,
          'drum_black', v_mps.drum_black,
          'drum_cyan', v_mps.drum_cyan,
          'drum_magenta', v_mps.drum_magenta,
          'drum_yellow', v_mps.drum_yellow,
          'waste_toner', v_mps.waste_toner,
          'fuser_unit', v_mps.fuser_unit,
          'transfer_belt', v_mps.transfer_belt,
          'maintenance_kit', v_mps.maintenance_kit_black,
          'device_status', v_mps.device_status,
          'device_status_description', v_mps.device_status_description,
          'panel_message', v_mps.panel_message,
          'last_error_message', v_mps.last_error_message
        ));
      END IF;

      IF v_live_json IS NULL AND v_machine.serial_number IS NOT NULL THEN
        SELECT counter_mono, counter_color, toner_black, toner_black_2, toner_cyan, toner_magenta, toner_yellow,
               drum_black, drum_cyan, drum_magenta, drum_yellow, waste_toner,
               device_status, reading_at
          INTO v_agent
          FROM public.agent_readings_history
         WHERE upper(serial_number) = upper(v_machine.serial_number)
         ORDER BY reading_at DESC
         LIMIT 1;
        IF FOUND THEN
          v_live_source := 'agent';
          v_live_json := jsonb_strip_nulls(jsonb_build_object(
            'source', 'agent',
            'last_update', v_agent.reading_at,
            'counter_mono', v_agent.counter_mono,
            'counter_color', v_agent.counter_color,
            'toner_black', v_agent.toner_black,
            'toner_black_2', v_agent.toner_black_2,
            'toner_cyan', v_agent.toner_cyan,
            'toner_magenta', v_agent.toner_magenta,
            'toner_yellow', v_agent.toner_yellow,
            'drum_black', v_agent.drum_black,
            'drum_cyan', v_agent.drum_cyan,
            'drum_magenta', v_agent.drum_magenta,
            'drum_yellow', v_agent.drum_yellow,
            'waste_toner', v_agent.waste_toner,
            'device_status', v_agent.device_status
          ));
        END IF;
      END IF;
    END IF;
  END IF;

  -- Effective IDs: prefer label assignment, fallback to machine record only when loaded
  IF v_machine_loaded THEN
    v_effective_client_id := COALESCE(v_label.client_id, v_machine.client_id);
    v_effective_location_id := COALESCE(v_label.client_location_id, v_machine.client_location_id);
  ELSE
    v_effective_client_id := v_label.client_id;
    v_effective_location_id := v_label.client_location_id;
  END IF;

  IF v_effective_client_id IS NOT NULL THEN
    SELECT id, company_name AS name INTO v_client FROM public.clients WHERE id = v_effective_client_id;
    IF FOUND THEN
      v_client_json := jsonb_build_object('id', v_client.id, 'name', v_client.name);
    END IF;
  END IF;

  IF v_effective_location_id IS NULL AND v_effective_client_id IS NOT NULL THEN
    SELECT id INTO v_effective_location_id
      FROM public.client_locations
     WHERE client_id = v_effective_client_id AND is_primary = true
     LIMIT 1;
    IF v_effective_location_id IS NULL THEN
      SELECT id INTO v_effective_location_id
        FROM public.client_locations
       WHERE client_id = v_effective_client_id
       LIMIT 2;
      IF (SELECT count(*) FROM public.client_locations WHERE client_id = v_effective_client_id) <> 1 THEN
        v_effective_location_id := NULL;
      END IF;
    END IF;
  END IF;

  IF v_effective_location_id IS NOT NULL THEN
    SELECT id, location_name AS name, city, address
      INTO v_location FROM public.client_locations WHERE id = v_effective_location_id;
    IF FOUND THEN
      v_location_json := jsonb_build_object(
        'id', v_location.id,
        'name', v_location.name,
        'city', v_location.city,
        'address', v_location.address
      );
    END IF;
  END IF;

  IF v_label.template_id IS NOT NULL THEN
    SELECT phone_text INTO v_phone FROM public.printer_qr_label_templates WHERE id = v_label.template_id;
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'qr_id', v_label.id,
    'short_code', v_label.short_code,
    'status', v_label.status,
    'company_id', v_label.company_id,
    'machine', v_machine_json,
    'client', v_client_json,
    'location', v_location_json,
    'support_phone', v_phone,
    'live', v_live_json,
    'live_source', v_live_source
  );
END;
$function$;
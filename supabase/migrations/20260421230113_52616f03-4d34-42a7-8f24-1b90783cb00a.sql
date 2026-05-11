CREATE OR REPLACE FUNCTION public.resolve_printer_qr_public(p_short_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_label public.printer_qr_labels;
  v_machine RECORD;
  v_client RECORD;
  v_location RECORD;
  v_phone text;
  v_machine_json jsonb := NULL;
  v_client_json jsonb := NULL;
  v_location_json jsonb := NULL;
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
           current_counter_bw, current_counter_color, has_color_counter
      INTO v_machine FROM public.machines WHERE id = v_label.machine_id;
    IF FOUND THEN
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
    END IF;
  END IF;

  IF v_label.client_id IS NOT NULL THEN
    SELECT id, company_name AS name INTO v_client FROM public.clients WHERE id = v_label.client_id;
    IF FOUND THEN
      v_client_json := jsonb_build_object('id', v_client.id, 'name', v_client.name);
    END IF;
  END IF;

  IF v_label.client_location_id IS NOT NULL THEN
    SELECT id, location_name AS name, city, address
      INTO v_location FROM public.client_locations WHERE id = v_label.client_location_id;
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
    'support_phone', v_phone
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_log_cascade(p_log_id uuid, p_updates jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_log RECORD;
  v_cascade_fields TEXT[] := ARRAY['machine_id','contract_id','priority','client_id','client_location_id','assigned_to','intervention_type','ticket_type'];
  v_field TEXT;
  v_cascade_sql TEXT := '';
  v_updated_children INT := 0;
BEGIN
  SELECT * INTO v_log FROM tickets
  WHERE id = p_log_id AND deleted_at IS NULL;
  
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket non trovato: %', p_log_id; END IF;

  -- Update the LOG itself
  EXECUTE format(
    'UPDATE tickets SET %s WHERE id = $1',
    (SELECT string_agg(format('%I = ($2->>%L)::%s', key, key, 
      CASE key
        WHEN 'machine_id' THEN 'uuid'
        WHEN 'contract_id' THEN 'uuid'
        WHEN 'client_id' THEN 'uuid'
        WHEN 'client_location_id' THEN 'uuid'
        WHEN 'assigned_to' THEN 'uuid'
        WHEN 'priority' THEN 'ticket_priority'
        WHEN 'ticket_type' THEN 'ticket_type_enum'
        WHEN 'intervention_type' THEN 'text'
        ELSE 'text'
      END
    ), ', ')
    FROM jsonb_object_keys(p_updates) AS key)
  ) USING p_log_id, p_updates;

  -- Cascade to open children (respecting is_manual_override)
  IF v_log.ticket_category = 'log' THEN
    FOR v_field IN SELECT unnest(v_cascade_fields) LOOP
      IF p_updates ? v_field THEN
        EXECUTE format(
          'UPDATE tickets SET %I = ($1->>%L)::%s WHERE parent_ticket_id = $2 AND ticket_category = %L AND status NOT IN (%L, %L) AND deleted_at IS NULL AND is_manual_override = false',
          v_field, v_field,
          CASE v_field
            WHEN 'machine_id' THEN 'uuid'
            WHEN 'contract_id' THEN 'uuid'
            WHEN 'client_id' THEN 'uuid'
            WHEN 'client_location_id' THEN 'uuid'
            WHEN 'assigned_to' THEN 'uuid'
            WHEN 'priority' THEN 'ticket_priority'
            WHEN 'ticket_type' THEN 'ticket_type_enum'
            WHEN 'intervention_type' THEN 'text'
            ELSE 'text'
          END,
          'attivita', 'chiuso', 'risolto'
        ) USING p_updates, p_log_id;
        
        GET DIAGNOSTICS v_updated_children = ROW_COUNT;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', p_log_id,
    'updated_children', v_updated_children
  );
END;
$function$;


-- Function that finds LOGs without auto-created activities and creates them
CREATE OR REPLACE FUNCTION public.fix_logs_missing_activities()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log RECORD;
  v_fixed INT := 0;
  v_activity_id UUID;
  v_results jsonb := '[]'::jsonb;
BEGIN
  -- Find all LOG tickets that have NO child activity with origin 'auto_on_log_creation'
  FOR v_log IN
    SELECT t.*
    FROM tickets t
    WHERE t.ticket_category = 'log'
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM tickets a
        WHERE a.parent_ticket_id = t.id
          AND a.ticket_category = 'attivita'
          AND a.activity_origin = 'auto_on_log_creation'
          AND a.deleted_at IS NULL
      )
  LOOP
    INSERT INTO tickets (
      company_id, parent_ticket_id, client_id, machine_id, contract_id,
      ticket_type, priority, subject, description, assigned_to,
      ticket_category, status, client_location_id, intervention_type,
      activity_origin
    ) VALUES (
      v_log.company_id, v_log.id, v_log.client_id, v_log.machine_id, v_log.contract_id,
      v_log.ticket_type, v_log.priority,
      'Attività per ' || v_log.ticket_number || ' - ' || v_log.subject,
      'Attività generata automaticamente dal LOG ' || v_log.ticket_number,
      v_log.assigned_to, 'attivita', 'aperto', v_log.client_location_id, v_log.intervention_type,
      'auto_on_log_creation'
    )
    RETURNING id INTO v_activity_id;

    v_fixed := v_fixed + 1;
    v_results := v_results || jsonb_build_object(
      'log_id', v_log.id,
      'log_number', v_log.ticket_number,
      'activity_id', v_activity_id
    );
  END LOOP;

  RETURN jsonb_build_object('fixed', v_fixed, 'details', v_results);
END;
$$;

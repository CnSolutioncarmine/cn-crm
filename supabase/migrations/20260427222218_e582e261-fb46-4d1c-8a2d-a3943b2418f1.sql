CREATE OR REPLACE FUNCTION public.create_log_with_activity(
  p_company_id UUID,
  p_client_id UUID,
  p_machine_id UUID DEFAULT NULL,
  p_contract_id UUID DEFAULT NULL,
  p_ticket_type TEXT DEFAULT 'guasto',
  p_priority TEXT DEFAULT 'normale',
  p_subject TEXT DEFAULT '',
  p_description TEXT DEFAULT NULL,
  p_requester_name TEXT DEFAULT NULL,
  p_requester_phone TEXT DEFAULT NULL,
  p_requester_email TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_client_location_id UUID DEFAULT NULL,
  p_intervention_type TEXT DEFAULT NULL,
  p_scheduled_date DATE DEFAULT NULL,
  p_scheduled_time TIME DEFAULT NULL,
  p_scheduled_end_time TIME DEFAULT NULL,
  p_status TEXT DEFAULT 'aperto',
  p_vehicle_id UUID DEFAULT NULL,
  p_appointment_confirmed BOOLEAN DEFAULT NULL,
  p_appointment_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log_id UUID;
  v_log_number TEXT;
  v_activity_id UUID;
  v_log RECORD;
BEGIN
  INSERT INTO tickets (
    company_id, client_id, machine_id, contract_id, ticket_type, priority,
    subject, description, requester_name, requester_phone, requester_email,
    assigned_to, notes, client_location_id, ticket_category,
    intervention_type, scheduled_date, scheduled_time, scheduled_end_time,
    status, vehicle_id, appointment_confirmed, appointment_notes
  ) VALUES (
    p_company_id, p_client_id, p_machine_id, p_contract_id, p_ticket_type::ticket_type, p_priority::ticket_priority,
    p_subject, p_description, p_requester_name, p_requester_phone, p_requester_email,
    p_assigned_to, p_notes, p_client_location_id, 'log',
    p_intervention_type, p_scheduled_date, p_scheduled_time, p_scheduled_end_time,
    p_status::ticket_status, p_vehicle_id, p_appointment_confirmed, p_appointment_notes
  )
  RETURNING id, ticket_number INTO v_log_id, v_log_number;

  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to,
    ticket_category, status, client_location_id, intervention_type,
    activity_origin,
    vehicle_id, scheduled_date, scheduled_time, scheduled_end_time,
    appointment_confirmed, appointment_notes, notes
  ) VALUES (
    p_company_id, v_log_id, p_client_id, p_machine_id, p_contract_id,
    p_ticket_type::ticket_type, p_priority::ticket_priority,
    'Attività per ' || v_log_number || ' - ' || p_subject,
    'Attività generata automaticamente dal LOG ' || v_log_number,
    p_assigned_to, 'attivita', 'aperto'::ticket_status, p_client_location_id, p_intervention_type,
    'auto_on_log_creation',
    p_vehicle_id, p_scheduled_date, p_scheduled_time, p_scheduled_end_time,
    p_appointment_confirmed, p_appointment_notes, p_notes
  )
  RETURNING id INTO v_activity_id;

  IF p_assigned_to IS NOT NULL THEN
    INSERT INTO ticket_assignments (ticket_id, employee_id, role)
    VALUES (v_activity_id, p_assigned_to, 'primary')
    ON CONFLICT (ticket_id, employee_id) DO NOTHING;
  END IF;

  SELECT * INTO v_log FROM tickets WHERE id = v_log_id;

  RETURN jsonb_build_object(
    'log_id', v_log_id,
    'log_number', v_log_number,
    'activity_id', v_activity_id,
    'success', true
  );
END;
$$;

UPDATE tickets a
SET vehicle_id = p.vehicle_id
FROM tickets p
WHERE a.parent_ticket_id = p.id
  AND a.ticket_category = 'attivita'
  AND a.vehicle_id IS NULL
  AND p.vehicle_id IS NOT NULL;
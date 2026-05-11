CREATE OR REPLACE FUNCTION public.close_log_with_otp(p_log_id uuid, p_closure_method text DEFAULT 'otp'::text, p_closure_reason_code text DEFAULT NULL::text, p_closure_notes text DEFAULT NULL::text, p_closure_session_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_log RECORD;
  v_closed_at TIMESTAMPTZ := now();
  v_user_id UUID := auth.uid();
  v_closure_activity_id UUID;
  v_closed_children INT := 0;
  v_is_admin_override BOOLEAN := (p_closure_method = 'override_admin');
  v_session_notes TEXT;
  v_session_signer TEXT;
BEGIN
  IF p_closure_session_id IS NOT NULL THEN
    SELECT * INTO v_log FROM tickets
    WHERE id = p_log_id AND closure_session_id = p_closure_session_id;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'idempotent', true, 'log_id', p_log_id);
    END IF;
  END IF;

  SELECT * INTO v_log FROM tickets
  WHERE id = p_log_id AND ticket_category = 'log' AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOG non trovato: %', p_log_id;
  END IF;

  IF v_log.status IN ('chiuso', 'risolto') AND NOT v_is_admin_override THEN
    IF v_log.status = 'chiuso' THEN
      RETURN jsonb_build_object('success', true, 'already_closed', true, 'log_id', p_log_id);
    END IF;
  END IF;

  IF p_closure_method = 'otp' AND v_log.close_otp_verified_at IS NULL THEN
    IF v_log.billable = true THEN
      RAISE EXCEPTION 'OTP non verificato. Impossibile chiudere un LOG a pagamento senza OTP.';
    END IF;
  END IF;

  IF v_is_admin_override THEN
    IF p_closure_notes IS NULL OR length(trim(p_closure_notes)) < 10 THEN
      RAISE EXCEPTION 'Chiusura amministrativa: motivazione obbligatoria (min 10 caratteri).';
    END IF;
  END IF;

  -- Recupera note dalla sessione di intervento se presente
  SELECT notes, customer_signer_name INTO v_session_notes, v_session_signer
  FROM intervention_sessions
  WHERE ticket_id = p_log_id
    AND status = 'completed'
    AND notes IS NOT NULL
    AND length(trim(notes)) > 0
  ORDER BY ended_at DESC NULLS LAST
  LIMIT 1;

  -- Chiudi attività figlie copiando le note di sessione
  UPDATE tickets
  SET
    status = 'chiuso',
    closed_at = v_closed_at,
    closed_by_system = true,
    activity_origin = COALESCE(activity_origin, 'manual'::activity_origin_type),
    intervention_notes = COALESCE(intervention_notes, v_session_notes),
    notes = CASE
      WHEN notes IS NOT NULL THEN notes || E'\n\n--- Chiusura automatica ---\nChiusa automaticamente alla chiusura del LOG'
      ELSE 'Chiusa automaticamente alla chiusura del LOG'
    END
  WHERE parent_ticket_id = p_log_id
    AND ticket_category = 'attivita'
    AND status NOT IN ('chiuso', 'risolto')
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_closed_children = ROW_COUNT;

  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to,
    ticket_category, status, closed_at, client_location_id, intervention_type,
    activity_origin, closed_by_system, intervention_notes
  ) VALUES (
    v_log.company_id, p_log_id, v_log.client_id, v_log.machine_id, v_log.contract_id,
    v_log.ticket_type, v_log.priority,
    CASE WHEN v_is_admin_override
      THEN 'Chiusura amministrativa LOG ' || v_log.ticket_number
      ELSE 'Chiusura LOG ' || v_log.ticket_number
    END,
    COALESCE(p_closure_notes, 'LOG chiuso'),
    v_log.assigned_to, 'attivita', 'chiuso', v_closed_at,
    v_log.client_location_id, v_log.intervention_type,
    (CASE WHEN v_is_admin_override THEN 'admin_override_closure' ELSE 'auto_on_log_closure' END)::activity_origin_type,
    true,
    v_session_notes
  )
  RETURNING id INTO v_closure_activity_id;

  UPDATE tickets SET
    status = 'chiuso',
    closed_at = v_closed_at,
    closure_method = p_closure_method::closure_method_type,
    closure_reason_code = p_closure_reason_code,
    closure_session_id = p_closure_session_id,
    closed_by_system = false,
    intervention_notes = COALESCE(intervention_notes, v_session_notes)
  WHERE id = p_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', p_log_id,
    'closure_activity_id', v_closure_activity_id,
    'closed_children', v_closed_children,
    'admin_override', v_is_admin_override,
    'session_notes_copied', v_session_notes IS NOT NULL
  );
END;
$function$;
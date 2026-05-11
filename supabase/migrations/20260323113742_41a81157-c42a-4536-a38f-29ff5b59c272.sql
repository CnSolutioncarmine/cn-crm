-- =============================================
-- CICLO 2: Funzioni RPC transazionali
-- CICLO 4: State Machine + Audit Trail
-- CICLO 5: Ereditarietà + Idempotenza
-- =============================================

-- =============================================
-- AUDIT TRAIL: ticket_events table
-- =============================================
CREATE TABLE IF NOT EXISTS public.ticket_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  field_changed TEXT,
  performed_by UUID,
  performed_at TIMESTAMPTZ DEFAULT now(),
  source TEXT DEFAULT 'web' CHECK (source IN ('web','mobile','system','api')),
  session_id UUID,
  notes TEXT,
  metadata JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_ticket_events_ticket_id ON public.ticket_events(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_events_event_type ON public.ticket_events(event_type);

ALTER TABLE public.ticket_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ticket_events_select_authenticated" ON public.ticket_events
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "ticket_events_insert_authenticated" ON public.ticket_events
  FOR INSERT TO authenticated WITH CHECK (true);

-- =============================================
-- STATE MACHINE: validate_ticket_transition
-- =============================================
CREATE OR REPLACE FUNCTION public.validate_ticket_transition(
  p_category TEXT,
  p_old_status TEXT,
  p_new_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed BOOLEAN := false;
BEGIN
  IF p_old_status = p_new_status THEN RETURN true; END IF;
  
  IF p_category = 'log' THEN
    v_allowed := CASE
      WHEN p_old_status = 'aperto' AND p_new_status IN ('assegnato','in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'assegnato' AND p_new_status IN ('in_lavorazione','aperto','chiuso') THEN true
      WHEN p_old_status = 'in_lavorazione' AND p_new_status IN ('in_attesa_ricambi','risolto','chiuso') THEN true
      WHEN p_old_status = 'in_attesa_ricambi' AND p_new_status IN ('in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'risolto' AND p_new_status = 'chiuso' THEN true
      -- chiuso can only transition via override (handled by protect_closed_log trigger)
      ELSE false
    END;
  ELSIF p_category = 'attivita' THEN
    v_allowed := CASE
      WHEN p_old_status = 'aperto' AND p_new_status IN ('assegnato','in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'assegnato' AND p_new_status IN ('in_lavorazione','aperto','chiuso') THEN true
      WHEN p_old_status = 'in_lavorazione' AND p_new_status IN ('in_attesa_ricambi','chiuso') THEN true
      WHEN p_old_status = 'in_attesa_ricambi' AND p_new_status IN ('in_lavorazione','chiuso') THEN true
      ELSE false
    END;
  ELSE
    -- Standard tickets: allow any transition
    v_allowed := true;
  END IF;
  
  RETURN v_allowed;
END;
$$;

-- State machine trigger
CREATE OR REPLACE FUNCTION public.enforce_ticket_state_machine()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NOT validate_ticket_transition(
      COALESCE(NEW.ticket_category, 'ticket'),
      OLD.status,
      NEW.status
    ) THEN
      RAISE EXCEPTION 'Transizione di stato non consentita: % → % per categoria %',
        OLD.status, NEW.status, COALESCE(NEW.ticket_category, 'ticket');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_state_machine ON public.tickets;
CREATE TRIGGER trg_enforce_state_machine
  BEFORE UPDATE OF status ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_ticket_state_machine();

-- =============================================
-- AUDIT TRIGGER: auto-log changes to ticket_events
-- =============================================
CREATE OR REPLACE FUNCTION public.log_ticket_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  
  IF TG_OP = 'INSERT' THEN
    INSERT INTO ticket_events (ticket_id, event_type, new_value, performed_by, source)
    VALUES (NEW.id, 'created', NEW.status, v_user_id, 'system');
    RETURN NEW;
  END IF;
  
  IF TG_OP = 'DELETE' THEN
    INSERT INTO ticket_events (ticket_id, event_type, old_value, performed_by, source, notes)
    VALUES (OLD.id, 'deleted', OLD.status, v_user_id, 'system', OLD.subject);
    RETURN OLD;
  END IF;
  
  -- UPDATE: track specific field changes
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO ticket_events (ticket_id, event_type, field_changed, old_value, new_value, performed_by, source)
    VALUES (NEW.id, 'status_changed', 'status', OLD.status, NEW.status, v_user_id, 'system');
  END IF;
  
  IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
    INSERT INTO ticket_events (ticket_id, event_type, field_changed, old_value, new_value, performed_by, source)
    VALUES (NEW.id, 'assigned', 'assigned_to', OLD.assigned_to::text, NEW.assigned_to::text, v_user_id, 'system');
  END IF;
  
  IF OLD.priority IS DISTINCT FROM NEW.priority THEN
    INSERT INTO ticket_events (ticket_id, event_type, field_changed, old_value, new_value, performed_by, source)
    VALUES (NEW.id, 'priority_changed', 'priority', OLD.priority::text, NEW.priority::text, v_user_id, 'system');
  END IF;
  
  IF OLD.machine_id IS DISTINCT FROM NEW.machine_id THEN
    INSERT INTO ticket_events (ticket_id, event_type, field_changed, old_value, new_value, performed_by, source)
    VALUES (NEW.id, 'field_changed', 'machine_id', OLD.machine_id::text, NEW.machine_id::text, v_user_id, 'system');
  END IF;
  
  IF OLD.contract_id IS DISTINCT FROM NEW.contract_id THEN
    INSERT INTO ticket_events (ticket_id, event_type, field_changed, old_value, new_value, performed_by, source)
    VALUES (NEW.id, 'field_changed', 'contract_id', OLD.contract_id::text, NEW.contract_id::text, v_user_id, 'system');
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_ticket_event ON public.tickets;
CREATE TRIGGER trg_log_ticket_event
  AFTER INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.log_ticket_event();

-- =============================================
-- RPC: create_log_with_activity
-- =============================================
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
  -- 1. Create the LOG
  INSERT INTO tickets (
    company_id, client_id, machine_id, contract_id, ticket_type, priority,
    subject, description, requester_name, requester_phone, requester_email,
    assigned_to, notes, client_location_id, ticket_category,
    intervention_type, scheduled_date, scheduled_time, scheduled_end_time,
    status, vehicle_id, appointment_confirmed, appointment_notes
  ) VALUES (
    p_company_id, p_client_id, p_machine_id, p_contract_id, p_ticket_type, p_priority,
    p_subject, p_description, p_requester_name, p_requester_phone, p_requester_email,
    p_assigned_to, p_notes, p_client_location_id, 'log',
    p_intervention_type, p_scheduled_date, p_scheduled_time, p_scheduled_end_time,
    p_status, p_vehicle_id, p_appointment_confirmed, p_appointment_notes
  )
  RETURNING id, ticket_number INTO v_log_id, v_log_number;

  -- 2. Create the initial activity inheriting all metadata
  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to,
    ticket_category, status, client_location_id, intervention_type,
    activity_origin
  ) VALUES (
    p_company_id, v_log_id, p_client_id, p_machine_id, p_contract_id,
    p_ticket_type, p_priority,
    'Attività per ' || v_log_number || ' - ' || p_subject,
    'Attività generata automaticamente dal LOG ' || v_log_number,
    p_assigned_to, 'attivita', 'aperto', p_client_location_id, p_intervention_type,
    'auto_on_log_creation'
  )
  RETURNING id INTO v_activity_id;

  -- 3. Return both IDs
  SELECT * INTO v_log FROM tickets WHERE id = v_log_id;
  
  RETURN jsonb_build_object(
    'log_id', v_log_id,
    'log_number', v_log_number,
    'activity_id', v_activity_id,
    'success', true
  );
END;
$$;

-- =============================================
-- RPC: create_activity_from_log
-- =============================================
CREATE OR REPLACE FUNCTION public.create_activity_from_log(
  p_log_id UUID,
  p_company_id UUID,
  p_subject TEXT,
  p_description TEXT DEFAULT NULL,
  p_assigned_to UUID DEFAULT NULL,
  p_ticket_type TEXT DEFAULT NULL,
  p_priority TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent RECORD;
  v_activity_id UUID;
  v_activity_number TEXT;
BEGIN
  -- Get parent LOG
  SELECT * INTO v_parent FROM tickets
  WHERE id = p_log_id AND ticket_category = 'log' AND deleted_at IS NULL;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOG non trovato o non valido: %', p_log_id;
  END IF;
  
  IF v_parent.status IN ('chiuso', 'risolto') THEN
    RAISE EXCEPTION 'Impossibile aggiungere attività a un LOG chiuso';
  END IF;

  -- Create activity inheriting from parent
  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to, notes,
    ticket_category, status, client_location_id, intervention_type,
    activity_origin
  ) VALUES (
    p_company_id, p_log_id,
    v_parent.client_id, v_parent.machine_id, v_parent.contract_id,
    COALESCE(p_ticket_type, v_parent.ticket_type),
    COALESCE(p_priority, v_parent.priority),
    p_subject, p_description,
    COALESCE(p_assigned_to, v_parent.assigned_to),
    p_notes, 'attivita', 'aperto',
    v_parent.client_location_id, v_parent.intervention_type,
    'manual'
  )
  RETURNING id, ticket_number INTO v_activity_id, v_activity_number;

  RETURN jsonb_build_object(
    'activity_id', v_activity_id,
    'activity_number', v_activity_number,
    'success', true
  );
END;
$$;

-- =============================================
-- RPC: close_log_with_otp (atomic closure)
-- =============================================
CREATE OR REPLACE FUNCTION public.close_log_with_otp(
  p_log_id UUID,
  p_closure_method TEXT DEFAULT 'otp',
  p_closure_reason_code TEXT DEFAULT NULL,
  p_closure_notes TEXT DEFAULT NULL,
  p_closure_session_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log RECORD;
  v_closed_at TIMESTAMPTZ := now();
  v_user_id UUID := auth.uid();
  v_closure_activity_id UUID;
  v_closed_children INT := 0;
BEGIN
  -- Idempotency check
  IF p_closure_session_id IS NOT NULL THEN
    SELECT * INTO v_log FROM tickets
    WHERE id = p_log_id AND closure_session_id = p_closure_session_id;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'idempotent', true, 'log_id', p_log_id);
    END IF;
  END IF;

  -- Get and validate LOG
  SELECT * INTO v_log FROM tickets
  WHERE id = p_log_id AND ticket_category = 'log' AND deleted_at IS NULL;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOG non trovato: %', p_log_id;
  END IF;
  
  IF v_log.status IN ('chiuso', 'risolto') THEN
    RETURN jsonb_build_object('success', true, 'already_closed', true, 'log_id', p_log_id);
  END IF;

  -- Validate OTP was verified (check close_otp_verified_at on ticket)
  IF p_closure_method = 'otp' AND v_log.close_otp_verified_at IS NULL THEN
    -- Check if billable - only billable tickets require OTP
    IF v_log.billable = true THEN
      RAISE EXCEPTION 'OTP non verificato. Impossibile chiudere un LOG a pagamento senza OTP.';
    END IF;
  END IF;

  -- 1. Close all open child activities
  UPDATE tickets
  SET 
    status = 'chiuso',
    closed_at = v_closed_at,
    closed_by_system = true,
    activity_origin = COALESCE(activity_origin, 'manual'),
    notes = CASE 
      WHEN notes IS NOT NULL THEN notes || E'\n\n--- Chiusura automatica ---\nChiusa automaticamente alla chiusura del LOG'
      ELSE 'Chiusa automaticamente alla chiusura del LOG'
    END
  WHERE parent_ticket_id = p_log_id
    AND ticket_category = 'attivita'
    AND status NOT IN ('chiuso', 'risolto')
    AND deleted_at IS NULL;
  
  GET DIAGNOSTICS v_closed_children = ROW_COUNT;

  -- 2. Create closure activity
  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to,
    ticket_category, status, closed_at, client_location_id, intervention_type,
    activity_origin, closed_by_system
  ) VALUES (
    v_log.company_id, p_log_id, v_log.client_id, v_log.machine_id, v_log.contract_id,
    v_log.ticket_type, v_log.priority,
    'Chiusura LOG ' || v_log.ticket_number,
    COALESCE(p_closure_notes, 'LOG chiuso'),
    v_log.assigned_to, 'attivita', 'chiuso', v_closed_at,
    v_log.client_location_id, v_log.intervention_type,
    'auto_on_log_closure', true
  )
  RETURNING id INTO v_closure_activity_id;

  -- 3. Close the LOG itself (bypass protect_closed_log by setting closure fields)
  UPDATE tickets SET
    status = 'chiuso',
    closed_at = v_closed_at,
    closure_method = p_closure_method::closure_method_type,
    closure_reason_code = p_closure_reason_code,
    closure_session_id = p_closure_session_id,
    otp_verified_by = CASE WHEN p_closure_method = 'otp' THEN v_user_id ELSE NULL END,
    closure_authorized_by = v_user_id
  WHERE id = p_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', p_log_id,
    'closure_activity_id', v_closure_activity_id,
    'closed_children', v_closed_children
  );
END;
$$;

-- =============================================
-- RPC: close_activity_continue (close + create follow-up)
-- =============================================
CREATE OR REPLACE FUNCTION public.close_activity_continue(
  p_activity_id UUID,
  p_notes TEXT DEFAULT NULL,
  p_next_subject TEXT DEFAULT 'Completamento intervento'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_activity RECORD;
  v_new_activity_id UUID;
  v_new_number TEXT;
  v_closed_at TIMESTAMPTZ := now();
BEGIN
  SELECT * INTO v_activity FROM tickets
  WHERE id = p_activity_id AND ticket_category = 'attivita' AND deleted_at IS NULL;
  
  IF NOT FOUND THEN RAISE EXCEPTION 'Attività non trovata: %', p_activity_id; END IF;
  IF v_activity.status IN ('chiuso', 'risolto') THEN
    RAISE EXCEPTION 'Attività già chiusa';
  END IF;

  -- Close current activity
  UPDATE tickets SET
    status = 'chiuso',
    closed_at = v_closed_at,
    notes = CASE 
      WHEN p_notes IS NOT NULL AND notes IS NOT NULL THEN notes || E'\n\n--- Chiusura ---\n' || p_notes
      WHEN p_notes IS NOT NULL THEN p_notes
      ELSE notes
    END
  WHERE id = p_activity_id;

  -- Create follow-up activity
  INSERT INTO tickets (
    company_id, parent_ticket_id, client_id, machine_id, contract_id,
    ticket_type, priority, subject, description, assigned_to,
    ticket_category, status, client_location_id, intervention_type,
    activity_origin
  ) VALUES (
    v_activity.company_id, v_activity.parent_ticket_id,
    v_activity.client_id, v_activity.machine_id, v_activity.contract_id,
    v_activity.ticket_type, v_activity.priority,
    p_next_subject,
    'Seguito di ' || v_activity.ticket_number,
    v_activity.assigned_to, 'attivita', 'aperto',
    v_activity.client_location_id, v_activity.intervention_type,
    'manual'
  )
  RETURNING id, ticket_number INTO v_new_activity_id, v_new_number;

  RETURN jsonb_build_object(
    'success', true,
    'closed_activity_id', p_activity_id,
    'new_activity_id', v_new_activity_id,
    'new_activity_number', v_new_number
  );
END;
$$;

-- =============================================
-- RPC: close_activity_close_log (close activity + close LOG atomically)
-- =============================================
CREATE OR REPLACE FUNCTION public.close_activity_close_log(
  p_activity_id UUID,
  p_notes TEXT DEFAULT NULL,
  p_closure_method TEXT DEFAULT 'otp',
  p_closure_session_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_activity RECORD;
  v_result JSONB;
BEGIN
  SELECT * INTO v_activity FROM tickets
  WHERE id = p_activity_id AND ticket_category = 'attivita' AND deleted_at IS NULL;
  
  IF NOT FOUND THEN RAISE EXCEPTION 'Attività non trovata'; END IF;
  IF v_activity.parent_ticket_id IS NULL THEN RAISE EXCEPTION 'Attività senza LOG padre'; END IF;

  -- Close the activity first
  UPDATE tickets SET
    status = 'chiuso',
    closed_at = now(),
    notes = CASE 
      WHEN p_notes IS NOT NULL AND notes IS NOT NULL THEN notes || E'\n\n--- Chiusura ---\n' || p_notes
      WHEN p_notes IS NOT NULL THEN p_notes
      ELSE notes
    END
  WHERE id = p_activity_id;

  -- Now close the LOG using close_log_with_otp
  v_result := close_log_with_otp(
    v_activity.parent_ticket_id,
    p_closure_method,
    NULL,
    p_notes,
    p_closure_session_id
  );

  RETURN jsonb_build_object(
    'success', true,
    'closed_activity_id', p_activity_id,
    'log_result', v_result
  );
END;
$$;

-- =============================================
-- RPC: delete_log_with_children (soft delete)
-- =============================================
CREATE OR REPLACE FUNCTION public.delete_log_with_children(
  p_log_id UUID,
  p_reason TEXT DEFAULT NULL,
  p_hard_delete BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log RECORD;
  v_user_id UUID := auth.uid();
  v_deleted_children INT;
BEGIN
  SELECT * INTO v_log FROM tickets WHERE id = p_log_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket non trovato: %', p_log_id; END IF;

  IF p_hard_delete AND v_log.status NOT IN ('aperto', 'assegnato') AND v_log.ticket_category = 'log' THEN
    RAISE EXCEPTION 'Hard delete consentito solo per LOG in bozza/non lavorati';
  END IF;

  IF p_hard_delete THEN
    -- Hard delete children first
    DELETE FROM tickets WHERE parent_ticket_id = p_log_id AND ticket_category = 'attivita';
    GET DIAGNOSTICS v_deleted_children = ROW_COUNT;
    -- Hard delete the ticket
    DELETE FROM tickets WHERE id = p_log_id;
  ELSE
    -- Soft delete children
    UPDATE tickets SET
      deleted_at = now(), deleted_by = v_user_id, deletion_reason = p_reason
    WHERE parent_ticket_id = p_log_id AND ticket_category = 'attivita' AND deleted_at IS NULL;
    GET DIAGNOSTICS v_deleted_children = ROW_COUNT;
    -- Soft delete the ticket
    UPDATE tickets SET
      deleted_at = now(), deleted_by = v_user_id, deletion_reason = p_reason
    WHERE id = p_log_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'deleted_children', v_deleted_children,
    'hard_delete', p_hard_delete
  );
END;
$$;

-- =============================================
-- RPC: update_log_cascade (update LOG + propagate to open children)
-- =============================================
CREATE OR REPLACE FUNCTION public.update_log_cascade(
  p_log_id UUID,
  p_updates JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  -- We need dynamic SQL to apply the JSONB updates
  EXECUTE format(
    'UPDATE tickets SET %s WHERE id = $1',
    (SELECT string_agg(format('%I = ($2->>%L)::%s', key, key, 
      CASE key
        WHEN 'machine_id' THEN 'uuid'
        WHEN 'contract_id' THEN 'uuid'
        WHEN 'client_id' THEN 'uuid'
        WHEN 'client_location_id' THEN 'uuid'
        WHEN 'assigned_to' THEN 'uuid'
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
$$;
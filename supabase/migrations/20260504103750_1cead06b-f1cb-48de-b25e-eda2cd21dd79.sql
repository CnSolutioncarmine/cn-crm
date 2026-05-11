-- 1) Colonna per ricordare il billable originale prima dell'override
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS force_billable_previous_billable BOOLEAN;

-- 2) Trigger che riconcilia billable/billing_status quando cambia force_billable_override
CREATE OR REPLACE FUNCTION public.sync_force_billable_override()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Override attivato (false/null -> true)
  IF COALESCE(NEW.force_billable_override, false) = true
     AND COALESCE(OLD.force_billable_override, false) = false THEN
    NEW.force_billable_previous_billable := OLD.billable;
    NEW.billable := true;
    -- se non già in stato terminale di fatturazione, forza pending
    IF COALESCE(NEW.billing_status, 'pending') NOT IN ('billed') THEN
      NEW.billing_status := 'pending';
    END IF;
    IF NEW.force_billable_at IS NULL THEN
      NEW.force_billable_at := now();
    END IF;
  END IF;

  -- Override disattivato (true -> false/null)
  IF COALESCE(NEW.force_billable_override, false) = false
     AND COALESCE(OLD.force_billable_override, false) = true THEN
    -- ripristina billable originale, default false se non salvato
    NEW.billable := COALESCE(OLD.force_billable_previous_billable, false);
    NEW.force_billable_previous_billable := NULL;
    NEW.force_billable_reason := NULL;
    NEW.force_billable_at := NULL;
    NEW.force_billable_by := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_force_billable_override ON public.tickets;
CREATE TRIGGER trg_sync_force_billable_override
  BEFORE UPDATE OF force_billable_override ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_force_billable_override();

-- 3) Aggiorna RPC close_log_with_otp per supportare chiusura amministrativa
CREATE OR REPLACE FUNCTION public.close_log_with_otp(
  p_log_id uuid,
  p_closure_method text DEFAULT 'otp',
  p_closure_reason_code text DEFAULT NULL,
  p_closure_notes text DEFAULT NULL,
  p_closure_session_id uuid DEFAULT NULL
)
RETURNS jsonb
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
  v_is_admin_override BOOLEAN := (p_closure_method = 'override_admin');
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

  IF v_log.status IN ('chiuso', 'risolto') AND NOT v_is_admin_override THEN
    -- per non-admin, già chiuso/risolto è idempotente
    IF v_log.status = 'chiuso' THEN
      RETURN jsonb_build_object('success', true, 'already_closed', true, 'log_id', p_log_id);
    END IF;
  END IF;

  -- Validate OTP only when method is 'otp'
  IF p_closure_method = 'otp' AND v_log.close_otp_verified_at IS NULL THEN
    IF v_log.billable = true THEN
      RAISE EXCEPTION 'OTP non verificato. Impossibile chiudere un LOG a pagamento senza OTP.';
    END IF;
  END IF;

  -- Admin override: motivazione obbligatoria nelle note
  IF v_is_admin_override THEN
    IF p_closure_notes IS NULL OR length(trim(p_closure_notes)) < 10 THEN
      RAISE EXCEPTION 'Chiusura amministrativa: motivazione obbligatoria (min 10 caratteri).';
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
    CASE WHEN v_is_admin_override
      THEN 'Chiusura amministrativa LOG ' || v_log.ticket_number
      ELSE 'Chiusura LOG ' || v_log.ticket_number
    END,
    COALESCE(p_closure_notes, 'LOG chiuso'),
    v_log.assigned_to, 'attivita', 'chiuso', v_closed_at,
    v_log.client_location_id, v_log.intervention_type,
    CASE WHEN v_is_admin_override THEN 'admin_override_closure' ELSE 'auto_on_log_closure' END,
    true
  )
  RETURNING id INTO v_closure_activity_id;

  -- 3. Close the LOG itself
  UPDATE tickets SET
    status = 'chiuso',
    closed_at = v_closed_at,
    closure_method = p_closure_method::closure_method_type,
    closure_reason_code = p_closure_reason_code,
    closure_session_id = p_closure_session_id,
    closed_by_system = false
  WHERE id = p_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'log_id', p_log_id,
    'closure_activity_id', v_closure_activity_id,
    'closed_children', v_closed_children,
    'admin_override', v_is_admin_override
  );
END;
$$;
-- Aggiorna RPC per notificare il backoffice (admin + responsabili tecnici) sulla stessa company
-- quando un tecnico assegna o riassegna un QR a una macchina (tipicamente in chiusura ticket).

CREATE OR REPLACE FUNCTION public.assign_printer_qr_to_machine(
  p_short_code text,
  p_machine_id uuid,
  p_ticket_id uuid DEFAULT NULL,
  p_force boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_short text;
  v_label record;
  v_machine record;
  v_existing_qr record;
  v_current_machine record;
  v_client_name text;
  v_technician_name text;
  v_ticket_number text;
  v_notif_title text;
  v_notif_message text;
  v_notif_action text;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unauthenticated');
  END IF;

  v_short := upper(trim(coalesce(p_short_code, '')));
  IF v_short = '' OR length(v_short) NOT BETWEEN 4 AND 16 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;

  SELECT id, short_code, status, machine_id, client_id, client_location_id, company_id
  INTO v_label
  FROM public.printer_qr_labels
  WHERE upper(short_code) = v_short
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  IF v_label.status = 'disattivo' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'inactive');
  END IF;

  SELECT m.id, m.brand, m.model, m.serial_number, m.client_id, m.client_location_id, m.company_id
  INTO v_machine
  FROM public.machines m
  WHERE m.id = p_machine_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'machine_not_found');
  END IF;

  IF v_label.company_id IS NOT NULL AND v_machine.company_id IS NOT NULL
     AND v_label.company_id <> v_machine.company_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'company_mismatch');
  END IF;

  IF v_machine.company_id IS NOT NULL AND NOT public.user_belongs_to_company(v_machine.company_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forbidden');
  END IF;

  -- Idempotente
  IF v_label.status = 'assegnato' AND v_label.machine_id = p_machine_id THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already', true,
      'qr_label_id', v_label.id,
      'short_code', v_label.short_code,
      'machine_id', p_machine_id
    );
  END IF;

  -- QR già su altra macchina
  IF v_label.status = 'assegnato' AND v_label.machine_id IS NOT NULL AND v_label.machine_id <> p_machine_id THEN
    IF NOT p_force THEN
      SELECT m.id, m.brand, m.model, m.serial_number, c.name AS client_name
      INTO v_current_machine
      FROM public.machines m
      LEFT JOIN public.clients c ON c.id = m.client_id
      WHERE m.id = v_label.machine_id;

      RETURN jsonb_build_object(
        'ok', false,
        'reason', 'already_assigned',
        'current_machine', jsonb_build_object(
          'id', v_current_machine.id,
          'brand', v_current_machine.brand,
          'model', v_current_machine.model,
          'serial', v_current_machine.serial_number,
          'client_name', v_current_machine.client_name
        )
      );
    END IF;

    INSERT INTO public.qr_assignment_logs (
      qr_label_id, machine_id, client_id, client_location_id,
      previous_machine_id, assigned_by, source, ticket_id, action, company_id
    ) VALUES (
      v_label.id, p_machine_id, v_machine.client_id, v_machine.client_location_id,
      v_label.machine_id, v_user_id, 'app_tecnico', p_ticket_id, 'reassign', v_machine.company_id
    );

    UPDATE public.printer_qr_labels
    SET machine_id = p_machine_id,
        client_id = v_machine.client_id,
        client_location_id = v_machine.client_location_id,
        status = 'assegnato',
        assigned_at = now(),
        assigned_by = v_user_id,
        updated_at = now()
    WHERE id = v_label.id;

    v_notif_action := 'reassign';
  ELSE
    -- QR libero -> assegna
    SELECT id, short_code INTO v_existing_qr
    FROM public.printer_qr_labels
    WHERE machine_id = p_machine_id
      AND status = 'assegnato'
      AND id <> v_label.id
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.printer_qr_labels
      SET machine_id = NULL,
          client_id = NULL,
          client_location_id = NULL,
          status = 'libero',
          assigned_at = NULL,
          assigned_by = NULL,
          updated_at = now()
      WHERE id = v_existing_qr.id;

      INSERT INTO public.qr_assignment_logs (
        qr_label_id, machine_id, previous_qr_label_id,
        assigned_by, source, ticket_id, action, company_id, notes
      ) VALUES (
        v_existing_qr.id, NULL, v_label.id,
        v_user_id, 'app_tecnico', p_ticket_id, 'replace_machine_qr', v_machine.company_id,
        'Sostituito da nuovo QR ' || v_label.short_code
      );
    END IF;

    UPDATE public.printer_qr_labels
    SET machine_id = p_machine_id,
        client_id = v_machine.client_id,
        client_location_id = v_machine.client_location_id,
        status = 'assegnato',
        assigned_at = now(),
        assigned_by = v_user_id,
        updated_at = now()
    WHERE id = v_label.id;

    INSERT INTO public.qr_assignment_logs (
      qr_label_id, machine_id, client_id, client_location_id,
      previous_qr_label_id, assigned_by, source, ticket_id, action, company_id
    ) VALUES (
      v_label.id, p_machine_id, v_machine.client_id, v_machine.client_location_id,
      CASE WHEN v_existing_qr.id IS NOT NULL THEN v_existing_qr.id ELSE NULL END,
      v_user_id, 'app_tecnico', p_ticket_id, 'assign', v_machine.company_id
    );

    v_notif_action := 'assign';
  END IF;

  -- ============= NOTIFICA BACKOFFICE =============
  -- Recupera dati per il messaggio
  BEGIN
    SELECT COALESCE(p.full_name, p.email, 'Tecnico')
    INTO v_technician_name
    FROM public.profiles p
    WHERE p.id = v_user_id
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_technician_name := 'Tecnico';
  END;

  SELECT c.name INTO v_client_name
  FROM public.clients c
  WHERE c.id = v_machine.client_id
  LIMIT 1;

  IF p_ticket_id IS NOT NULL THEN
    BEGIN
      SELECT t.ticket_number INTO v_ticket_number
      FROM public.tickets t
      WHERE t.id = p_ticket_id
      LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_ticket_number := NULL;
    END;
  END IF;

  v_notif_title := CASE
    WHEN v_notif_action = 'reassign' THEN 'QR riassociato a MIF'
    ELSE 'QR associato a MIF'
  END;

  v_notif_message := COALESCE(v_technician_name, 'Tecnico') ||
    CASE WHEN v_notif_action = 'reassign' THEN ' ha riassociato' ELSE ' ha associato' END ||
    ' il QR ' || v_label.short_code ||
    ' alla MIF ' || COALESCE(v_machine.brand, '') || ' ' || COALESCE(v_machine.model, '') ||
    COALESCE(' (S/N ' || v_machine.serial_number || ')', '') ||
    COALESCE(' — Cliente: ' || v_client_name, '') ||
    COALESCE(' — Ticket ' || v_ticket_number, '');

  -- Inserisci una notifica per ogni admin / responsabile_tecnico della company
  INSERT INTO public.notifications (
    company_id, user_id, type, title, message, reference_type, reference_id
  )
  SELECT
    v_machine.company_id,
    ur.user_id,
    'system',
    v_notif_title,
    v_notif_message,
    CASE WHEN p_ticket_id IS NOT NULL THEN 'ticket' ELSE 'qr_label' END,
    COALESCE(p_ticket_id, v_label.id)
  FROM public.user_roles ur
  WHERE ur.role IN ('admin', 'responsabile_tecnico')
    AND ur.user_id <> v_user_id
    AND (
      v_machine.company_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_companies uc
        WHERE uc.user_id = ur.user_id
          AND uc.company_id = v_machine.company_id
      )
    );

  RETURN jsonb_build_object(
    'ok', true,
    'qr_label_id', v_label.id,
    'short_code', v_label.short_code,
    'machine_id', p_machine_id,
    'reassigned', (v_notif_action = 'reassign')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_printer_qr_to_machine(text, uuid, uuid, boolean) TO authenticated;
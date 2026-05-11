-- 1. Tabella log assegnazioni QR
CREATE TABLE IF NOT EXISTS public.qr_assignment_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_label_id uuid NOT NULL REFERENCES public.printer_qr_labels(id) ON DELETE CASCADE,
  machine_id uuid REFERENCES public.machines(id) ON DELETE SET NULL,
  client_id uuid,
  client_location_id uuid,
  previous_machine_id uuid,
  previous_qr_label_id uuid,
  assigned_by uuid,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'app_tecnico' CHECK (source IN ('app_tecnico','backoffice','api')),
  ticket_id uuid REFERENCES public.tickets(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('assign','reassign','replace_machine_qr','unassign')),
  company_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_assignment_logs_qr_label ON public.qr_assignment_logs(qr_label_id);
CREATE INDEX IF NOT EXISTS idx_qr_assignment_logs_machine ON public.qr_assignment_logs(machine_id);
CREATE INDEX IF NOT EXISTS idx_qr_assignment_logs_ticket ON public.qr_assignment_logs(ticket_id);
CREATE INDEX IF NOT EXISTS idx_qr_assignment_logs_company ON public.qr_assignment_logs(company_id);

ALTER TABLE public.qr_assignment_logs ENABLE ROW LEVEL SECURITY;

-- Lettura per utenti della stessa company
CREATE POLICY "qr_assignment_logs_select_company"
ON public.qr_assignment_logs
FOR SELECT
TO authenticated
USING (
  company_id IS NULL OR public.user_belongs_to_company(company_id)
);

-- Insert ammesso solo via security-definer (RPC). Nessuna policy insert per utenti normali.

-- 2. RPC assign_printer_qr_to_machine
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
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unauthenticated');
  END IF;

  v_short := upper(trim(coalesce(p_short_code, '')));
  IF v_short = '' OR length(v_short) NOT BETWEEN 4 AND 16 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;

  -- Lookup label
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

  -- Lookup machine
  SELECT m.id, m.brand, m.model, m.serial_number, m.client_id, m.client_location_id, m.company_id
  INTO v_machine
  FROM public.machines m
  WHERE m.id = p_machine_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'machine_not_found');
  END IF;

  -- Verifica company match
  IF v_label.company_id IS NOT NULL AND v_machine.company_id IS NOT NULL
     AND v_label.company_id <> v_machine.company_id THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'company_mismatch');
  END IF;

  -- Verifica utente appartiene alla company
  IF v_machine.company_id IS NOT NULL AND NOT public.user_belongs_to_company(v_machine.company_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forbidden');
  END IF;

  -- CASO: QR già assegnato a questa stessa macchina (idempotente)
  IF v_label.status = 'assegnato' AND v_label.machine_id = p_machine_id THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already', true,
      'qr_label_id', v_label.id,
      'short_code', v_label.short_code,
      'machine_id', p_machine_id
    );
  END IF;

  -- CASO: QR già assegnato ad altra macchina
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

    -- force = true: riassegna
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

    RETURN jsonb_build_object(
      'ok', true,
      'qr_label_id', v_label.id,
      'short_code', v_label.short_code,
      'machine_id', p_machine_id,
      'reassigned', true
    );
  END IF;

  -- CASO: QR libero -> assegna
  -- Se la macchina aveva già un altro QR assegnato, liberalo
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

  -- Assegnazione semplice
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

  RETURN jsonb_build_object(
    'ok', true,
    'qr_label_id', v_label.id,
    'short_code', v_label.short_code,
    'machine_id', p_machine_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.assign_printer_qr_to_machine(text, uuid, uuid, boolean) TO authenticated;
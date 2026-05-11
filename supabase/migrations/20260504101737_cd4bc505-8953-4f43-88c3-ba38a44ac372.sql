
-- Add audit columns to contracts
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS terminated_at timestamptz,
  ADD COLUMN IF NOT EXISTS termination_reason text,
  ADD COLUMN IF NOT EXISTS successor_contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS predecessor_contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS transferred_to_client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_contracts_successor ON public.contracts(successor_contract_id);
CREATE INDEX IF NOT EXISTS idx_contracts_predecessor ON public.contracts(predecessor_contract_id);

-- Function: pre-flight checks
CREATE OR REPLACE FUNCTION public.check_transfer_blockers(
  p_machine_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_warnings jsonb := '[]'::jsonb;
  v_unbilled_fees int := 0;
  v_open_copies int := 0;
  v_last_reading date;
  v_active_contracts int := 0;
BEGIN
  -- Unbilled fee rows on contracts that include this machine
  SELECT COUNT(*) INTO v_unbilled_fees
  FROM public.fee_billing_rows fbr
  WHERE fbr.invoice_id IS NULL
    AND fbr.contract_id IN (
      SELECT cm.contract_id FROM public.contract_machines cm WHERE cm.machine_id = p_machine_id
    );

  IF v_unbilled_fees > 0 THEN
    v_warnings := v_warnings || jsonb_build_object(
      'level','warning','code','unbilled_fees',
      'message', v_unbilled_fees || ' righe canone non ancora fatturate sui contratti collegati'
    );
  END IF;

  -- Open copy billing rows
  BEGIN
    SELECT COUNT(*) INTO v_open_copies
    FROM public.copy_billing_rows cbr
    WHERE cbr.invoice_id IS NULL
      AND cbr.machine_id = p_machine_id;

    IF v_open_copies > 0 THEN
      v_warnings := v_warnings || jsonb_build_object(
        'level','warning','code','open_copies',
        'message', v_open_copies || ' righe copie non ancora fatturate per questa macchina'
      );
    END IF;
  EXCEPTION WHEN undefined_column OR undefined_table THEN
    NULL;
  END;

  -- Last meter reading
  SELECT MAX(reading_date) INTO v_last_reading
  FROM public.meter_readings
  WHERE machine_id = p_machine_id;

  IF v_last_reading IS NULL OR v_last_reading < (CURRENT_DATE - INTERVAL '60 days') THEN
    v_warnings := v_warnings || jsonb_build_object(
      'level','warning','code','stale_readings',
      'message', 'Letture contatori mancanti o vecchie (ultima: ' || COALESCE(v_last_reading::text, 'mai') || ')'
    );
  END IF;

  -- Active contracts count
  SELECT COUNT(*) INTO v_active_contracts
  FROM public.contract_machines cm
  JOIN public.contracts c ON c.id = cm.contract_id
  WHERE cm.machine_id = p_machine_id
    AND c.status = 'active'
    AND c.terminated_at IS NULL;

  RETURN jsonb_build_object(
    'machine_id', p_machine_id,
    'active_contracts', v_active_contracts,
    'warnings', v_warnings
  );
END;
$$;

-- Function: transfer machine v2
CREATE OR REPLACE FUNCTION public.transfer_machine_v2(
  p_machine_id uuid,
  p_to_client_id uuid,
  p_to_address text,
  p_to_city text,
  p_to_province text,
  p_to_cap text,
  p_reason_code text,
  p_reason_notes text,
  p_event_date timestamptz,
  p_reset_counters boolean,
  p_mode text,                      -- 'subentro' | 'termina_e_nuovo' | 'solo_macchina'
  p_contract_ids uuid[] DEFAULT NULL,
  p_new_contract_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_machine record;
  v_from_client_id uuid;
  v_from_company uuid;
  v_to_company uuid;
  v_user uuid := auth.uid();
  v_history_id uuid;
  v_contract_id uuid;
  v_last_bw bigint;
  v_last_color bigint;
  v_from_location text;
  v_to_location text;
BEGIN
  IF p_mode NOT IN ('subentro','termina_e_nuovo','solo_macchina') THEN
    RAISE EXCEPTION 'Modalità non valida: %', p_mode;
  END IF;

  SELECT * INTO v_machine FROM public.machines WHERE id = p_machine_id;
  IF v_machine IS NULL THEN RAISE EXCEPTION 'Macchina non trovata'; END IF;

  v_from_client_id := v_machine.client_id;
  IF v_from_client_id = p_to_client_id THEN
    RAISE EXCEPTION 'La macchina è già assegnata al cliente di destinazione';
  END IF;

  -- Company membership checks
  SELECT company_id INTO v_from_company FROM public.clients WHERE id = v_from_client_id;
  SELECT company_id INTO v_to_company FROM public.clients WHERE id = p_to_client_id;

  IF NOT public.user_belongs_to_company(v_from_company)
     OR NOT public.user_belongs_to_company(v_to_company) THEN
    RAISE EXCEPTION 'Permessi insufficienti per il trasferimento tra queste aziende';
  END IF;

  v_from_location := COALESCE(v_machine.installation_address, '') ||
                     CASE WHEN v_machine.installation_city IS NOT NULL THEN ', ' || v_machine.installation_city ELSE '' END;
  v_to_location := COALESCE(p_to_address, '') ||
                   CASE WHEN p_to_city IS NOT NULL THEN ', ' || p_to_city ELSE '' END;

  -- Update machine: client + location
  UPDATE public.machines
  SET client_id = p_to_client_id,
      installation_address = COALESCE(p_to_address, installation_address),
      installation_city = COALESCE(p_to_city, installation_city),
      installation_province = COALESCE(p_to_province, installation_province),
      installation_cap = COALESCE(p_to_cap, installation_cap),
      updated_at = now()
  WHERE id = p_machine_id;

  -- Mode-specific contract logic
  IF p_mode = 'subentro' AND p_contract_ids IS NOT NULL THEN
    FOREACH v_contract_id IN ARRAY p_contract_ids LOOP
      UPDATE public.contracts
      SET client_id = p_to_client_id,
          transferred_to_client_id = p_to_client_id,
          updated_at = now()
      WHERE id = v_contract_id;

      INSERT INTO public.contract_history (
        contract_id, event_type, event_date, notes, created_by, new_values
      ) VALUES (
        v_contract_id, 'transferred', p_event_date,
        'Subentro contratto a nuovo cliente: ' || COALESCE(p_reason_notes,''),
        v_user,
        jsonb_build_object('from_client', v_from_client_id, 'to_client', p_to_client_id, 'reason_code', p_reason_code)
      );
    END LOOP;

  ELSIF p_mode = 'termina_e_nuovo' AND p_contract_ids IS NOT NULL THEN
    FOREACH v_contract_id IN ARRAY p_contract_ids LOOP
      UPDATE public.contracts
      SET terminated_at = p_event_date,
          termination_reason = COALESCE(p_reason_notes, p_reason_code),
          successor_contract_id = p_new_contract_id,
          status = 'terminated'::contract_status,
          updated_at = now()
      WHERE id = v_contract_id;

      INSERT INTO public.contract_history (
        contract_id, event_type, event_date, notes, created_by, new_values
      ) VALUES (
        v_contract_id, 'terminated', p_event_date,
        'Risoluzione per trasferimento MIF: ' || COALESCE(p_reason_notes,''),
        v_user,
        jsonb_build_object('reason_code', p_reason_code, 'successor_contract_id', p_new_contract_id)
      );
    END LOOP;

    -- Link predecessor on the new contract
    IF p_new_contract_id IS NOT NULL AND array_length(p_contract_ids, 1) > 0 THEN
      UPDATE public.contracts
      SET predecessor_contract_id = p_contract_ids[1],
          updated_at = now()
      WHERE id = p_new_contract_id;
    END IF;
  END IF;
  -- 'solo_macchina': nothing on contracts

  -- Counter reset (closing reading)
  IF p_reset_counters THEN
    SELECT current_bw, current_color INTO v_last_bw, v_last_color
    FROM public.meter_readings
    WHERE machine_id = p_machine_id
    ORDER BY reading_date DESC, created_at DESC
    LIMIT 1;

    IF v_last_bw IS NOT NULL OR v_last_color IS NOT NULL THEN
      INSERT INTO public.meter_readings (
        machine_id, reading_date, current_bw, current_color, notes, created_by
      ) VALUES (
        p_machine_id, p_event_date::date,
        COALESCE(v_last_bw, 0), COALESCE(v_last_color, 0),
        'Lettura di chiusura per trasferimento MIF (' || COALESCE(p_reason_code,'') || ')',
        v_user
      );
    END IF;
  END IF;

  -- Machine history (relocation)
  INSERT INTO public.machine_history (
    machine_id, event_type, event_date, from_client_id, to_client_id,
    from_location, to_location, notes, metadata, created_by
  ) VALUES (
    p_machine_id, 'relocation', p_event_date, v_from_client_id, p_to_client_id,
    NULLIF(v_from_location, ''), NULLIF(v_to_location, ''),
    p_reason_notes,
    jsonb_build_object(
      'mode', p_mode,
      'reason_code', p_reason_code,
      'reset_counters', p_reset_counters,
      'contract_ids', to_jsonb(COALESCE(p_contract_ids, ARRAY[]::uuid[])),
      'new_contract_id', p_new_contract_id
    ),
    v_user
  ) RETURNING id INTO v_history_id;

  RETURN jsonb_build_object(
    'success', true,
    'history_id', v_history_id,
    'mode', p_mode,
    'machine_id', p_machine_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_transfer_blockers(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_machine_v2(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean,text,uuid[],uuid) TO authenticated;

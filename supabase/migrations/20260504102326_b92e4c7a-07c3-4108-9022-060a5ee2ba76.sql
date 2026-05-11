
-- Add link from meter_readings to the machine_history relocation event
ALTER TABLE public.meter_readings
  ADD COLUMN IF NOT EXISTS transfer_history_id uuid REFERENCES public.machine_history(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_meter_readings_transfer ON public.meter_readings(transfer_history_id) WHERE transfer_history_id IS NOT NULL;

-- Replace transfer_machine_v2 with full counter snapshot + baseline logic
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
  p_mode text,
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
  v_origin_contract_id uuid;
  v_baseline_bw int;
  v_baseline_color int;
  v_current_bw int;
  v_current_color int;
  v_should_reset_baseline boolean;
  v_from_location text;
  v_to_location text;
  v_closing_reading_id uuid;
BEGIN
  IF p_mode NOT IN ('subentro','termina_e_nuovo','solo_macchina') THEN
    RAISE EXCEPTION 'Modalità non valida: %', p_mode;
  END IF;

  SELECT * INTO v_machine FROM public.machines WHERE id = p_machine_id FOR UPDATE;
  IF v_machine IS NULL THEN RAISE EXCEPTION 'Macchina non trovata'; END IF;

  v_from_client_id := v_machine.client_id;
  IF v_from_client_id = p_to_client_id THEN
    RAISE EXCEPTION 'La macchina è già assegnata al cliente di destinazione';
  END IF;

  SELECT company_id INTO v_from_company FROM public.clients WHERE id = v_from_client_id;
  SELECT company_id INTO v_to_company FROM public.clients WHERE id = p_to_client_id;

  IF NOT public.user_belongs_to_company(v_from_company)
     OR NOT public.user_belongs_to_company(v_to_company) THEN
    RAISE EXCEPTION 'Permessi insufficienti per il trasferimento tra queste aziende';
  END IF;

  -- Snapshot counters BEFORE
  v_baseline_bw := COALESCE(v_machine.initial_counter_bw, 0);
  v_baseline_color := COALESCE(v_machine.initial_counter_color, 0);
  v_current_bw := COALESCE(v_machine.current_counter_bw, 0);
  v_current_color := COALESCE(v_machine.current_counter_color, 0);

  v_from_location := COALESCE(v_machine.installation_address, '') ||
                     CASE WHEN v_machine.installation_city IS NOT NULL THEN ', ' || v_machine.installation_city ELSE '' END;
  v_to_location := COALESCE(p_to_address, '') ||
                   CASE WHEN p_to_city IS NOT NULL THEN ', ' || p_to_city ELSE '' END;

  -- Determine origin contract for closing reading link
  IF p_contract_ids IS NOT NULL AND array_length(p_contract_ids,1) > 0 THEN
    v_origin_contract_id := p_contract_ids[1];
  ELSE
    SELECT cm.contract_id INTO v_origin_contract_id
    FROM public.contract_machines cm
    JOIN public.contracts c ON c.id = cm.contract_id
    WHERE cm.machine_id = p_machine_id
      AND c.status = 'active'
      AND c.terminated_at IS NULL
    ORDER BY c.start_date DESC NULLS LAST
    LIMIT 1;
  END IF;

  -- Decide baseline reset logic per mode
  -- subentro: keep baseline (continuity)  unless user explicitly forces reset
  -- termina_e_nuovo: always reset (new contract starts at 0)
  -- solo_macchina: reset by default (new client owns counters from now), respect explicit false only via mode override
  IF p_mode = 'subentro' THEN
    v_should_reset_baseline := COALESCE(p_reset_counters, false);
  ELSE
    v_should_reset_baseline := COALESCE(p_reset_counters, true);
  END IF;

  -- Insert machine_history first so we can link the reading to it
  INSERT INTO public.machine_history (
    machine_id, event_type, event_date, from_client_id, to_client_id,
    from_location, to_location, related_contract_id, notes, metadata, created_by
  ) VALUES (
    p_machine_id, 'relocation', p_event_date, v_from_client_id, p_to_client_id,
    NULLIF(v_from_location, ''), NULLIF(v_to_location, ''),
    v_origin_contract_id,
    p_reason_notes,
    jsonb_build_object(
      'mode', p_mode,
      'reason_code', p_reason_code,
      'reset_counters', v_should_reset_baseline,
      'contract_ids', to_jsonb(COALESCE(p_contract_ids, ARRAY[]::uuid[])),
      'new_contract_id', p_new_contract_id,
      'snapshot', jsonb_build_object(
        'before', jsonb_build_object(
          'baseline_bw', v_baseline_bw,
          'baseline_color', v_baseline_color,
          'current_bw', v_current_bw,
          'current_color', v_current_color,
          'used_bw', GREATEST(v_current_bw - v_baseline_bw, 0),
          'used_color', GREATEST(v_current_color - v_baseline_color, 0)
        ),
        'after', jsonb_build_object(
          'baseline_bw', CASE WHEN v_should_reset_baseline THEN v_current_bw ELSE v_baseline_bw END,
          'baseline_color', CASE WHEN v_should_reset_baseline THEN v_current_color ELSE v_baseline_color END,
          'current_bw', v_current_bw,
          'current_color', v_current_color
        )
      )
    ),
    v_user
  ) RETURNING id INTO v_history_id;

  -- Always insert a closing reading (snapshot of counters at transfer time)
  INSERT INTO public.meter_readings (
    machine_id, contract_id, reading_date, reading_at,
    counter_bw, counter_color, source, notes, created_by, transfer_history_id
  ) VALUES (
    p_machine_id, v_origin_contract_id,
    (p_event_date - INTERVAL '1 second')::date,
    p_event_date - INTERVAL '1 second',
    v_current_bw, v_current_color,
    'manuale'::reading_source,
    'Lettura di chiusura per trasferimento MIF (' || p_mode || ' / ' || COALESCE(p_reason_code,'') || ')',
    v_user, v_history_id
  ) RETURNING id INTO v_closing_reading_id;

  -- Update machine: client + location + optional baseline reset
  UPDATE public.machines
  SET client_id = p_to_client_id,
      installation_address = COALESCE(p_to_address, installation_address),
      installation_city = COALESCE(p_to_city, installation_city),
      installation_province = COALESCE(p_to_province, installation_province),
      installation_cap = COALESCE(p_to_cap, installation_cap),
      initial_counter_bw = CASE WHEN v_should_reset_baseline THEN v_current_bw ELSE initial_counter_bw END,
      initial_counter_color = CASE WHEN v_should_reset_baseline THEN v_current_color ELSE initial_counter_color END,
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
        jsonb_build_object(
          'from_client', v_from_client_id,
          'to_client', p_to_client_id,
          'reason_code', p_reason_code,
          'transfer_history_id', v_history_id,
          'closing_reading_id', v_closing_reading_id,
          'counters_at_transfer', jsonb_build_object('bw', v_current_bw, 'color', v_current_color)
        )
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
        jsonb_build_object(
          'reason_code', p_reason_code,
          'successor_contract_id', p_new_contract_id,
          'transfer_history_id', v_history_id,
          'closing_reading_id', v_closing_reading_id,
          'final_counters', jsonb_build_object('bw', v_current_bw, 'color', v_current_color)
        )
      );
    END LOOP;

    IF p_new_contract_id IS NOT NULL AND array_length(p_contract_ids, 1) > 0 THEN
      UPDATE public.contracts
      SET predecessor_contract_id = p_contract_ids[1],
          updated_at = now()
      WHERE id = p_new_contract_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'history_id', v_history_id,
    'closing_reading_id', v_closing_reading_id,
    'mode', p_mode,
    'machine_id', p_machine_id,
    'baseline_reset', v_should_reset_baseline,
    'snapshot', jsonb_build_object(
      'before_baseline_bw', v_baseline_bw,
      'before_baseline_color', v_baseline_color,
      'current_bw', v_current_bw,
      'current_color', v_current_color
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.transfer_machine_v2(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean,text,uuid[],uuid) TO authenticated;

-- Helper: full counter timeline for a machine (transfers + readings)
CREATE OR REPLACE FUNCTION public.get_machine_transfer_snapshot(p_machine_id uuid)
RETURNS TABLE (
  history_id uuid,
  event_date timestamptz,
  from_client_name text,
  to_client_name text,
  mode text,
  reason_code text,
  baseline_before_bw int,
  baseline_before_color int,
  current_at_transfer_bw int,
  current_at_transfer_color int,
  baseline_after_bw int,
  baseline_after_color int,
  used_at_origin_bw int,
  used_at_origin_color int,
  closing_reading_id uuid,
  notes text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    mh.id,
    mh.event_date,
    fc.company_name,
    tc.company_name,
    (mh.metadata->>'mode')::text,
    (mh.metadata->>'reason_code')::text,
    NULLIF((mh.metadata#>>'{snapshot,before,baseline_bw}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,before,baseline_color}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,before,current_bw}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,before,current_color}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,after,baseline_bw}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,after,baseline_color}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,before,used_bw}'),'')::int,
    NULLIF((mh.metadata#>>'{snapshot,before,used_color}'),'')::int,
    mr.id,
    mh.notes
  FROM public.machine_history mh
  LEFT JOIN public.clients fc ON fc.id = mh.from_client_id
  LEFT JOIN public.clients tc ON tc.id = mh.to_client_id
  LEFT JOIN public.meter_readings mr ON mr.transfer_history_id = mh.id
  WHERE mh.machine_id = p_machine_id
    AND mh.event_type = 'relocation'
  ORDER BY mh.event_date DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_machine_transfer_snapshot(uuid) TO authenticated;

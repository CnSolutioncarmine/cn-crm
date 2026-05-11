
-- 1. Audit table for contract type changes
CREATE TABLE IF NOT EXISTS public.contract_type_changes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID,
  from_type TEXT NOT NULL,
  to_type TEXT NOT NULL,
  from_monthly_fee NUMERIC(10,2),
  to_monthly_fee NUMERIC(10,2),
  from_bank_received_amount NUMERIC(12,2),
  to_bank_received_amount NUMERIC(12,2),
  reason TEXT NOT NULL,
  notes TEXT,
  changed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contract_type_changes_contract ON public.contract_type_changes(contract_id);
CREATE INDEX IF NOT EXISTS idx_contract_type_changes_company ON public.contract_type_changes(company_id);

ALTER TABLE public.contract_type_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_type_changes_select_company"
  ON public.contract_type_changes FOR SELECT
  USING (public.user_belongs_to_company(company_id));

CREATE POLICY "contract_type_changes_insert_company"
  ON public.contract_type_changes FOR INSERT
  WITH CHECK (public.user_belongs_to_company(company_id));

-- 2. Auto-fill company_id from contract on insert
CREATE OR REPLACE FUNCTION public.contract_type_changes_set_company()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.company_id IS NULL THEN
    SELECT company_id INTO NEW.company_id FROM public.contracts WHERE id = NEW.contract_id;
  END IF;
  IF NEW.changed_by IS NULL THEN
    NEW.changed_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contract_type_changes_set_company ON public.contract_type_changes;
CREATE TRIGGER trg_contract_type_changes_set_company
  BEFORE INSERT ON public.contract_type_changes
  FOR EACH ROW EXECUTE FUNCTION public.contract_type_changes_set_company();

-- 3. RPC to transfer a machine from one client to another atomically
CREATE OR REPLACE FUNCTION public.transfer_machine(
  p_machine_id UUID,
  p_to_client_id UUID,
  p_to_address TEXT,
  p_to_city TEXT,
  p_to_province TEXT,
  p_to_cap TEXT,
  p_reason_code TEXT,
  p_reason_notes TEXT,
  p_event_date TIMESTAMPTZ DEFAULT now(),
  p_reset_counters BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_history_id UUID;
  v_from_client_id UUID;
  v_from_address TEXT;
  v_machine_company UUID;
  v_dest_company UUID;
  v_current_bw INTEGER;
  v_current_color INTEGER;
BEGIN
  SELECT client_id, 
         COALESCE(installation_address,'') || ', ' || COALESCE(installation_city,''),
         company_id, current_counter_bw, current_counter_color
    INTO v_from_client_id, v_from_address, v_machine_company, v_current_bw, v_current_color
    FROM public.machines WHERE id = p_machine_id;

  IF v_machine_company IS NULL THEN
    RAISE EXCEPTION 'Machine not found';
  END IF;

  SELECT company_id INTO v_dest_company FROM public.clients WHERE id = p_to_client_id;

  IF NOT public.user_belongs_to_company(v_machine_company)
     OR NOT public.user_belongs_to_company(v_dest_company) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  -- Update machine
  UPDATE public.machines
     SET client_id = p_to_client_id,
         installation_address = COALESCE(p_to_address, installation_address),
         installation_city = COALESCE(p_to_city, installation_city),
         installation_province = COALESCE(p_to_province, installation_province),
         installation_cap = COALESCE(p_to_cap, installation_cap),
         updated_at = now()
   WHERE id = p_machine_id;

  -- Insert history row
  INSERT INTO public.machine_history (
    machine_id, event_type, event_date,
    from_client_id, to_client_id,
    from_location, to_location,
    notes, metadata, created_by
  ) VALUES (
    p_machine_id, 'relocation', p_event_date,
    v_from_client_id, p_to_client_id,
    v_from_address,
    COALESCE(p_to_address,'') || ', ' || COALESCE(p_to_city,''),
    p_reason_notes,
    jsonb_build_object(
      'reason_code', p_reason_code,
      'reset_counters', p_reset_counters,
      'counters_at_transfer', jsonb_build_object('bw', v_current_bw, 'color', v_current_color)
    ),
    auth.uid()
  ) RETURNING id INTO v_history_id;

  -- Optionally reset counters baseline
  IF p_reset_counters THEN
    UPDATE public.machines
       SET initial_counter_bw = current_counter_bw,
           initial_counter_color = current_counter_color
     WHERE id = p_machine_id;
  END IF;

  RETURN v_history_id;
END;
$$;

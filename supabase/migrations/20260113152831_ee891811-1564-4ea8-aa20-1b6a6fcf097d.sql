
-- =====================================================
-- FASE 5: Multi-Macchina + Gestione Costi Copia Avanzata
-- =====================================================

-- 1. Tabella contract_machines (Parco macchine in contratto)
CREATE TABLE IF NOT EXISTS public.contract_machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  machine_id uuid REFERENCES public.machines(id) ON DELETE RESTRICT NOT NULL,
  
  -- Date validità
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date,
  
  -- SLA specifico per macchina
  sla_enabled boolean DEFAULT true,
  
  -- Copie incluse per questa macchina
  included_copies_bw integer DEFAULT 0,
  included_copies_color integer DEFAULT 0,
  extra_copy_cost_bw numeric(10,4) DEFAULT 0,
  extra_copy_cost_color numeric(10,4) DEFAULT 0,
  
  -- Ubicazione e sede
  location_name text,
  location_address text,
  
  -- Metadati
  is_primary boolean DEFAULT false,
  machine_type text DEFAULT 'mif', -- 'mif', 'optional', 'accessory'
  replacement_reason text,
  notes text,
  
  company_id uuid REFERENCES public.companies(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indici per contract_machines
CREATE INDEX IF NOT EXISTS idx_contract_machines_contract ON public.contract_machines(contract_id);
CREATE INDEX IF NOT EXISTS idx_contract_machines_machine ON public.contract_machines(machine_id);
CREATE INDEX IF NOT EXISTS idx_contract_machines_company ON public.contract_machines(company_id);
CREATE INDEX IF NOT EXISTS idx_contract_machines_active ON public.contract_machines(contract_id) WHERE end_date IS NULL;

-- RLS per contract_machines
ALTER TABLE public.contract_machines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_machines_select" ON public.contract_machines
  FOR SELECT USING (true);

CREATE POLICY "contract_machines_insert" ON public.contract_machines
  FOR INSERT WITH CHECK (true);

CREATE POLICY "contract_machines_update" ON public.contract_machines
  FOR UPDATE USING (true);

CREATE POLICY "contract_machines_delete" ON public.contract_machines
  FOR DELETE USING (true);

-- 2. Tabella copy_counter_groups (Gruppi Contatori)
CREATE TABLE IF NOT EXISTS public.copy_counter_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  counter_type text NOT NULL CHECK (counter_type IN ('bw', 'color', 'mixed')),
  
  -- Periodicità
  processing_frequency text DEFAULT 'monthly',
  billing_frequency text DEFAULT 'monthly',
  solar_year boolean DEFAULT false,
  
  -- Soglia e conguaglio
  threshold_type text DEFAULT 'period',
  adjustment_type text DEFAULT 'none',
  
  -- Date validità
  start_date date NOT NULL,
  end_date date,
  
  description text,
  company_id uuid REFERENCES public.companies(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indici
CREATE INDEX IF NOT EXISTS idx_copy_counter_groups_contract ON public.copy_counter_groups(contract_id);
CREATE INDEX IF NOT EXISTS idx_copy_counter_groups_company ON public.copy_counter_groups(company_id);

-- RLS
ALTER TABLE public.copy_counter_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "copy_counter_groups_all" ON public.copy_counter_groups FOR ALL USING (true);

-- 3. Tabella copy_price_tiers (Fasce Prezzo)
CREATE TABLE IF NOT EXISTS public.copy_price_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  counter_group_id uuid REFERENCES public.copy_counter_groups(id) ON DELETE CASCADE NOT NULL,
  from_copies integer NOT NULL DEFAULT 0,
  to_copies integer, -- NULL = illimitato
  price_per_copy numeric(10,4) NOT NULL DEFAULT 0,
  invoice_description text,
  position integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Indici
CREATE INDEX IF NOT EXISTS idx_copy_price_tiers_group ON public.copy_price_tiers(counter_group_id);

-- RLS
ALTER TABLE public.copy_price_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "copy_price_tiers_all" ON public.copy_price_tiers FOR ALL USING (true);

-- 4. Tabella counter_group_machines (Macchine associate al gruppo)
CREATE TABLE IF NOT EXISTS public.counter_group_machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  counter_group_id uuid REFERENCES public.copy_counter_groups(id) ON DELETE CASCADE NOT NULL,
  contract_machine_id uuid REFERENCES public.contract_machines(id) ON DELETE CASCADE NOT NULL,
  multiplier numeric(5,2) DEFAULT 1.00,
  start_date date NOT NULL,
  end_date date,
  created_at timestamptz DEFAULT now()
);

-- Indici
CREATE INDEX IF NOT EXISTS idx_counter_group_machines_group ON public.counter_group_machines(counter_group_id);
CREATE INDEX IF NOT EXISTS idx_counter_group_machines_cm ON public.counter_group_machines(contract_machine_id);

-- RLS
ALTER TABLE public.counter_group_machines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "counter_group_machines_all" ON public.counter_group_machines FOR ALL USING (true);

-- 5. Tabella copy_billing_periods (Righe Fatturazione Costi Copia)
CREATE TABLE IF NOT EXISTS public.copy_billing_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  counter_group_id uuid REFERENCES public.copy_counter_groups(id) ON DELETE SET NULL,
  contract_machine_id uuid REFERENCES public.contract_machines(id) ON DELETE SET NULL,
  machine_id uuid REFERENCES public.machines(id),
  
  -- Periodo
  period_start date NOT NULL,
  period_end date NOT NULL,
  period_number integer NOT NULL,
  
  -- Contatori
  counter_start_bw integer DEFAULT 0,
  counter_end_bw integer,
  counter_start_color integer DEFAULT 0,
  counter_end_color integer,
  
  -- Copie calcolate
  copies_produced_bw integer DEFAULT 0,
  copies_produced_color integer DEFAULT 0,
  copies_included_bw integer DEFAULT 0,
  copies_included_color integer DEFAULT 0,
  copies_excess_bw integer DEFAULT 0,
  copies_excess_color integer DEFAULT 0,
  rollover_in_bw integer DEFAULT 0,
  rollover_in_color integer DEFAULT 0,
  rollover_out_bw integer DEFAULT 0,
  rollover_out_color integer DEFAULT 0,
  
  -- Costi
  unit_cost_bw numeric(10,4) DEFAULT 0,
  unit_cost_color numeric(10,4) DEFAULT 0,
  tier_breakdown jsonb,
  total_cost numeric(10,2) DEFAULT 0,
  
  -- Stato
  status text DEFAULT 'open' CHECK (status IN ('open', 'closed', 'invoiced')),
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  billed_at date,
  
  company_id uuid REFERENCES public.companies(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE (contract_id, machine_id, period_start)
);

-- Indici
CREATE INDEX IF NOT EXISTS idx_copy_billing_periods_contract ON public.copy_billing_periods(contract_id);
CREATE INDEX IF NOT EXISTS idx_copy_billing_periods_machine ON public.copy_billing_periods(machine_id);
CREATE INDEX IF NOT EXISTS idx_copy_billing_periods_status ON public.copy_billing_periods(status);
CREATE INDEX IF NOT EXISTS idx_copy_billing_periods_company ON public.copy_billing_periods(company_id);

-- RLS
ALTER TABLE public.copy_billing_periods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "copy_billing_periods_all" ON public.copy_billing_periods FOR ALL USING (true);

-- 6. Tabella contract_labor_settings (Impostazioni Manodopera)
CREATE TABLE IF NOT EXISTS public.contract_labor_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL UNIQUE,
  
  -- Tipi listino
  price_list_type text DEFAULT 'default',
  charge_code text,
  
  -- Tipi servizio abilitati
  intervention_enabled boolean DEFAULT true,
  installation_enabled boolean DEFAULT true,
  hotline_enabled boolean DEFAULT true,
  remote_assistance_enabled boolean DEFAULT true,
  
  -- Modalità addebito manodopera
  labor_charge_mode text DEFAULT 'hourly',
  min_billable_minutes integer DEFAULT 0,
  rounding_minutes integer DEFAULT 1,
  fractional_billing boolean DEFAULT true,
  
  -- Laboratorio
  lab_non_billable_minutes integer DEFAULT 0,
  lab_min_billable_minutes integer DEFAULT 0,
  
  -- On-site
  onsite_non_billable_minutes integer DEFAULT 0,
  onsite_min_billable_minutes integer DEFAULT 0,
  
  -- Tariffa ridotta
  reduced_rate_enabled boolean DEFAULT false,
  reduced_rate_percent numeric(5,2) DEFAULT 0,
  reduced_rate_fixed numeric(10,2) DEFAULT 0,
  reduced_rate_after_minutes integer DEFAULT 0,
  
  company_id uuid REFERENCES public.companies(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE public.contract_labor_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_labor_settings_all" ON public.contract_labor_settings FOR ALL USING (true);

-- 7. Tabella contract_extra_charges (Altri Addebiti)
CREATE TABLE IF NOT EXISTS public.contract_extra_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  
  charge_type text NOT NULL,
  enabled boolean DEFAULT false,
  
  -- Modalità calcolo
  rate_type text,
  rate_value numeric(10,4) DEFAULT 0,
  
  -- Distanza
  distance_mode text,
  
  -- Tariffa ridotta
  reduced_rate_enabled boolean DEFAULT false,
  reduced_rate_percent numeric(5,2) DEFAULT 0,
  reduced_rate_after_minutes integer DEFAULT 0,
  
  -- Listino
  from_price_list boolean DEFAULT false,
  
  notes text,
  company_id uuid REFERENCES public.companies(id),
  created_at timestamptz DEFAULT now()
);

-- Indice
CREATE INDEX IF NOT EXISTS idx_contract_extra_charges_contract ON public.contract_extra_charges(contract_id);

-- RLS
ALTER TABLE public.contract_extra_charges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_extra_charges_all" ON public.contract_extra_charges FOR ALL USING (true);

-- 8. Nuovi campi su contracts
ALTER TABLE public.contracts 
  ADD COLUMN IF NOT EXISTS billing_notes text,
  ADD COLUMN IF NOT EXISTS annotation_1 text,
  ADD COLUMN IF NOT EXISTS annotation_2 text,
  ADD COLUMN IF NOT EXISTS annotation_3 text,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_terms_days integer DEFAULT 30,
  ADD COLUMN IF NOT EXISTS bank_name text,
  ADD COLUMN IF NOT EXISTS bank_branch text,
  ADD COLUMN IF NOT EXISTS iban text,
  ADD COLUMN IF NOT EXISTS notice_period_client_months integer DEFAULT 2,
  ADD COLUMN IF NOT EXISTS notice_period_company_months integer DEFAULT 2,
  ADD COLUMN IF NOT EXISTS extension_days integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_type text DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS unit_fee numeric(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_quantity numeric(5,2) DEFAULT 1,
  ADD COLUMN IF NOT EXISTS fee_discount_1 numeric(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_discount_2 numeric(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS financing_fee numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS service_fee numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_paid boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS deposit_amount numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS copy_cost_start_date date,
  ADD COLUMN IF NOT EXISTS copy_cost_end_date date,
  ADD COLUMN IF NOT EXISTS copy_billing_prop_days integer DEFAULT 0;

-- 9. Trigger per updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_contract_machines_updated_at ON public.contract_machines;
CREATE TRIGGER update_contract_machines_updated_at
  BEFORE UPDATE ON public.contract_machines
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_copy_counter_groups_updated_at ON public.copy_counter_groups;
CREATE TRIGGER update_copy_counter_groups_updated_at
  BEFORE UPDATE ON public.copy_counter_groups
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_copy_billing_periods_updated_at ON public.copy_billing_periods;
CREATE TRIGGER update_copy_billing_periods_updated_at
  BEFORE UPDATE ON public.copy_billing_periods
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_contract_labor_settings_updated_at ON public.contract_labor_settings;
CREATE TRIGGER update_contract_labor_settings_updated_at
  BEFORE UPDATE ON public.contract_labor_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

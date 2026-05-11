-- Create contract_services table (Service definitions)
CREATE TABLE public.contract_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES public.companies(id),
  service_code text NOT NULL,
  service_code_2 text,
  service_name text NOT NULL,
  quantity integer DEFAULT 1,
  recurrence text DEFAULT 'monthly',
  preferred_days jsonb DEFAULT '{"mon": false, "tue": false, "wed": false, "thu": false, "fri": false, "sat": false, "sun": false, "holiday": false}'::jsonb,
  alert_days integer DEFAULT 5,
  billing_type text DEFAULT 'per_service',
  payment_method text,
  single_charge boolean DEFAULT false,
  service_delivery_on text DEFAULT 'machine',
  unit_price numeric(10,4) DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create contract_service_planning table (Service planning/scheduling)
CREATE TABLE public.contract_service_planning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES public.contracts(id) ON DELETE CASCADE NOT NULL,
  service_id uuid REFERENCES public.contract_services(id) ON DELETE CASCADE NOT NULL,
  machine_id uuid REFERENCES public.machines(id),
  company_id uuid REFERENCES public.companies(id),
  
  -- Planning data
  planned_year integer NOT NULL,
  planned_month integer NOT NULL,
  planned_day integer,
  planned_date date,
  is_holiday boolean DEFAULT false,
  
  -- Execution data
  executed_year integer,
  executed_month integer,
  executed_day integer,
  executed_date date,
  
  -- Log/Activity references
  log_code text,
  log_type text,
  activity_code text,
  activity_type text,
  
  -- Financial data
  amount numeric(10,2) DEFAULT 0,
  notes text,
  
  -- Billing period
  period_from date,
  period_to date,
  issue_date date,
  
  -- Status
  execution_status text DEFAULT 'pending',
  billing_status text DEFAULT 'to_bill',
  invoice_date date,
  invoice_number text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.contract_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_service_planning ENABLE ROW LEVEL SECURITY;

-- Policies for contract_services
CREATE POLICY "Users can view contract_services" ON public.contract_services
  FOR SELECT USING (true);

CREATE POLICY "Users can insert contract_services" ON public.contract_services
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update contract_services" ON public.contract_services
  FOR UPDATE USING (true);

CREATE POLICY "Users can delete contract_services" ON public.contract_services
  FOR DELETE USING (true);

-- Policies for contract_service_planning
CREATE POLICY "Users can view contract_service_planning" ON public.contract_service_planning
  FOR SELECT USING (true);

CREATE POLICY "Users can insert contract_service_planning" ON public.contract_service_planning
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update contract_service_planning" ON public.contract_service_planning
  FOR UPDATE USING (true);

CREATE POLICY "Users can delete contract_service_planning" ON public.contract_service_planning
  FOR DELETE USING (true);

-- Create indexes for performance
CREATE INDEX idx_contract_services_contract_id ON public.contract_services(contract_id);
CREATE INDEX idx_contract_service_planning_contract_id ON public.contract_service_planning(contract_id);
CREATE INDEX idx_contract_service_planning_service_id ON public.contract_service_planning(service_id);
CREATE INDEX idx_contract_service_planning_planned_date ON public.contract_service_planning(planned_date);
CREATE INDEX idx_contract_service_planning_execution_status ON public.contract_service_planning(execution_status);
CREATE INDEX idx_contract_service_planning_billing_status ON public.contract_service_planning(billing_status);
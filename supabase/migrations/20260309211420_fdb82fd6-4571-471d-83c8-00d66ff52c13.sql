
-- 1. Add billed column to meter_readings
ALTER TABLE public.meter_readings ADD COLUMN IF NOT EXISTS billed boolean DEFAULT false;

-- 2. Add auto_publish_ecommerce to products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS auto_publish_ecommerce boolean DEFAULT false;

-- 3. Create payroll_summaries table
CREATE TABLE IF NOT EXISTS public.payroll_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id),
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL,
  total_hours numeric(8,2) DEFAULT 0,
  overtime_hours numeric(8,2) DEFAULT 0,
  leave_days integer DEFAULT 0,
  sick_days integer DEFAULT 0,
  permission_hours numeric(8,2) DEFAULT 0,
  gross_amount numeric(12,2) DEFAULT 0,
  net_amount numeric(12,2) DEFAULT 0,
  notes text,
  status text DEFAULT 'bozza' CHECK (status IN ('bozza', 'confermato', 'pagato')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, month, year)
);

ALTER TABLE public.payroll_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view payroll" ON public.payroll_summaries
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage payroll" ON public.payroll_summaries
  FOR ALL TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id))
  WITH CHECK (public.is_company_admin(auth.uid(), company_id));

-- 4. Create supplier_invoices table
CREATE TABLE IF NOT EXISTS public.supplier_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id),
  supplier_name text NOT NULL,
  supplier_vat text,
  invoice_number text NOT NULL,
  invoice_date date NOT NULL,
  due_date date,
  subtotal numeric(12,2) DEFAULT 0,
  vat_amount numeric(12,2) DEFAULT 0,
  total_amount numeric(12,2) NOT NULL,
  currency text DEFAULT 'EUR',
  payment_method text,
  payment_status text DEFAULT 'da_pagare' CHECK (payment_status IN ('da_pagare', 'pagato', 'parziale', 'scaduto')),
  file_url text,
  xml_raw text,
  parsed_data jsonb,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.supplier_invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view supplier invoices" ON public.supplier_invoices
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage supplier invoices" ON public.supplier_invoices
  FOR ALL TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id))
  WITH CHECK (public.is_company_admin(auth.uid(), company_id));

-- 5. Enable realtime on tickets and fleet_alerts
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.fleet_alerts;


CREATE TABLE public.sales_commission_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE,
  rule_type TEXT NOT NULL,
  calc_basis TEXT NOT NULL DEFAULT 'fatturato',
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.sales_commission_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view commission rules for their company"
  ON public.sales_commission_rules FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can insert commission rules"
  ON public.sales_commission_rules FOR INSERT TO authenticated
  WITH CHECK (public.is_company_admin(auth.uid(), company_id));

CREATE POLICY "Admins can update commission rules"
  ON public.sales_commission_rules FOR UPDATE TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id));

CREATE POLICY "Admins can delete commission rules"
  ON public.sales_commission_rules FOR DELETE TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id));

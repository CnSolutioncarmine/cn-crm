
-- sales_targets: Target assegnati ai commerciali
CREATE TABLE public.sales_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  period_type TEXT NOT NULL CHECK (period_type IN ('mensile', 'trimestrale', 'quadrimestrale', 'annuale')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  target_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sales_targets in their company"
  ON public.sales_targets FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage sales_targets"
  ON public.sales_targets FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

-- sales_prizes: Premi configurati dal manager
CREATE TABLE public.sales_prizes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  target_threshold NUMERIC(12,2) NOT NULL DEFAULT 0,
  prize_type TEXT NOT NULL CHECK (prize_type IN ('bonus_fisso', 'percentuale')),
  prize_value NUMERIC(12,2) NOT NULL DEFAULT 0,
  period_type TEXT NOT NULL CHECK (period_type IN ('mensile', 'trimestrale', 'quadrimestrale', 'annuale')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  awarded BOOLEAN NOT NULL DEFAULT false,
  awarded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_prizes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sales_prizes in their company"
  ON public.sales_prizes FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage sales_prizes"
  ON public.sales_prizes FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

-- sales_commissions_log: Log provvigioni maturate
CREATE TABLE public.sales_commissions_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  commission_id UUID REFERENCES public.sales_commissions(id) ON DELETE SET NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2),
  description TEXT,
  period_start DATE,
  period_end DATE,
  status TEXT NOT NULL DEFAULT 'maturata' CHECK (status IN ('maturata', 'pagata')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_commissions_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view commissions_log in their company"
  ON public.sales_commissions_log FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage commissions_log"
  ON public.sales_commissions_log FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.is_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

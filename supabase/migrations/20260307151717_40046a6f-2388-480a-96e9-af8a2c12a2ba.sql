
CREATE TABLE public.sales_referrers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  referrer_type TEXT NOT NULL DEFAULT 'azienda',
  company_name TEXT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  fiscal_code TEXT,
  vat_number TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  city TEXT,
  province TEXT,
  postal_code TEXT,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  iban TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_commissions 
  ADD COLUMN referrer_id UUID REFERENCES public.sales_referrers(id) ON DELETE SET NULL;

ALTER TABLE public.sales_referrers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view referrers of their company" ON public.sales_referrers
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert referrers for their company" ON public.sales_referrers
  FOR INSERT TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update referrers of their company" ON public.sales_referrers
  FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete referrers of their company" ON public.sales_referrers
  FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

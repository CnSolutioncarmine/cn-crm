
-- Table to store per-quote service selections for SALES quotes
CREATE TABLE public.sales_quote_services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.sales_quotes(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.quote_included_services(id) ON DELETE CASCADE,
  included BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sales_quote_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sales quote services"
ON public.sales_quote_services FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales_quotes sq
    WHERE sq.id = sales_quote_services.quote_id
      AND public.user_belongs_to_company(auth.uid(), sq.company_id)
  )
);

CREATE POLICY "Users can insert sales quote services"
ON public.sales_quote_services FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.sales_quotes sq
    WHERE sq.id = sales_quote_services.quote_id
      AND public.user_belongs_to_company(auth.uid(), sq.company_id)
  )
);

CREATE POLICY "Users can update sales quote services"
ON public.sales_quote_services FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales_quotes sq
    WHERE sq.id = sales_quote_services.quote_id
      AND public.user_belongs_to_company(auth.uid(), sq.company_id)
  )
);

CREATE POLICY "Users can delete sales quote services"
ON public.sales_quote_services FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales_quotes sq
    WHERE sq.id = sales_quote_services.quote_id
      AND public.user_belongs_to_company(auth.uid(), sq.company_id)
  )
);

CREATE INDEX idx_sales_quote_services_quote_id ON public.sales_quote_services(quote_id);

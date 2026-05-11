
-- Tabella servizi inclusi configurabili per preventivi
CREATE TABLE public.quote_included_services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon_type TEXT NOT NULL DEFAULT 'wrench',
  applies_to TEXT NOT NULL DEFAULT 'entrambi' CHECK (applies_to IN ('noleggio', 'vendita', 'entrambi')),
  default_included BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.quote_included_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their company services"
  ON public.quote_included_services FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert their company services"
  ON public.quote_included_services FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update their company services"
  ON public.quote_included_services FOR UPDATE
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete their company services"
  ON public.quote_included_services FOR DELETE
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE TRIGGER update_quote_included_services_updated_at
  BEFORE UPDATE ON public.quote_included_services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tabella associazione servizi-preventivo
CREATE TABLE public.rental_quote_services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.rental_quotes(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.quote_included_services(id) ON DELETE CASCADE,
  included BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(quote_id, service_id)
);

ALTER TABLE public.rental_quote_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view quote services"
  ON public.rental_quote_services FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.rental_quotes rq
    WHERE rq.id = quote_id
    AND public.user_belongs_to_company(auth.uid(), rq.company_id)
  ));

CREATE POLICY "Users can insert quote services"
  ON public.rental_quote_services FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.rental_quotes rq
    WHERE rq.id = quote_id
    AND public.user_belongs_to_company(auth.uid(), rq.company_id)
  ));

CREATE POLICY "Users can update quote services"
  ON public.rental_quote_services FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.rental_quotes rq
    WHERE rq.id = quote_id
    AND public.user_belongs_to_company(auth.uid(), rq.company_id)
  ));

CREATE POLICY "Users can delete quote services"
  ON public.rental_quote_services FOR DELETE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.rental_quotes rq
    WHERE rq.id = quote_id
    AND public.user_belongs_to_company(auth.uid(), rq.company_id)
  ));

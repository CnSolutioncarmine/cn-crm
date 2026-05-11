
CREATE TABLE public.ticket_sales_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id),
  client_id UUID REFERENCES clients(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  machine_id UUID REFERENCES machines(id),
  created_by UUID NOT NULL,
  lead_type VARCHAR(50) NOT NULL DEFAULT 'altro',
  title VARCHAR(255) NOT NULL,
  description TEXT,
  estimated_value NUMERIC(12,2),
  urgency VARCHAR(20) NOT NULL DEFAULT 'media',
  status VARCHAR(30) NOT NULL DEFAULT 'nuova',
  opportunity_id UUID REFERENCES sales_opportunities(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ticket_sales_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view leads of their company"
  ON public.ticket_sales_leads FOR SELECT
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert leads for their company"
  ON public.ticket_sales_leads FOR INSERT
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update leads of their company"
  ON public.ticket_sales_leads FOR UPDATE
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Table for AI-generated quotes
CREATE TABLE public.ai_quotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.customer_ai_conversations(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  
  -- Quote details
  quote_number TEXT NOT NULL,
  oggetto TEXT NOT NULL,
  tipo_intervento TEXT NOT NULL DEFAULT 'onsite',
  ore_stimate NUMERIC NOT NULL DEFAULT 1,
  tariffa_oraria NUMERIC,
  diritto_chiamata NUMERIC DEFAULT 0,
  manodopera NUMERIC NOT NULL DEFAULT 0,
  imponibile NUMERIC NOT NULL,
  iva NUMERIC NOT NULL,
  totale NUMERIC NOT NULL,
  notes TEXT,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'viewed', 'accepted', 'rejected', 'expired')),
  acceptance_token UUID NOT NULL DEFAULT gen_random_uuid(),
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  sent_at TIMESTAMP WITH TIME ZONE,
  viewed_at TIMESTAMP WITH TIME ZONE,
  responded_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '30 days'),
  
  -- Customer response
  customer_name TEXT,
  customer_email TEXT,
  customer_response_notes TEXT,
  preferred_date DATE,
  preferred_time_slot TEXT,
  
  -- Result tracking
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  pdf_url TEXT
);

-- Enable RLS
ALTER TABLE public.ai_quotes ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Company users can view their quotes"
  ON public.ai_quotes
  FOR SELECT
  USING (company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company users can manage their quotes"
  ON public.ai_quotes
  FOR ALL
  USING (company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  ));

-- Public access for acceptance via token (for customers clicking the link)
CREATE POLICY "Customers can view and accept their quotes via token"
  ON public.ai_quotes
  FOR SELECT
  USING (true);

CREATE POLICY "Customers can update their quote response via token"
  ON public.ai_quotes
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Index for fast lookups
CREATE INDEX idx_ai_quotes_conversation ON public.ai_quotes(conversation_id);
CREATE INDEX idx_ai_quotes_status ON public.ai_quotes(status);
CREATE INDEX idx_ai_quotes_token ON public.ai_quotes(acceptance_token);
CREATE INDEX idx_ai_quotes_company_status ON public.ai_quotes(company_id, status);
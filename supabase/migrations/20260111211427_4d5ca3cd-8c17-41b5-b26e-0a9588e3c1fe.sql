-- Create table to link multiple quotes to opportunities
CREATE TABLE public.opportunity_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID REFERENCES public.sales_opportunities(id) ON DELETE CASCADE NOT NULL,
  quote_type TEXT NOT NULL CHECK (quote_type IN ('rental', 'sales')),
  rental_quote_id UUID REFERENCES public.rental_quotes(id) ON DELETE CASCADE,
  sales_quote_id UUID REFERENCES public.sales_quotes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  
  -- Ensure exactly one quote reference based on type
  CONSTRAINT check_quote_reference CHECK (
    (quote_type = 'rental' AND rental_quote_id IS NOT NULL AND sales_quote_id IS NULL) OR
    (quote_type = 'sales' AND sales_quote_id IS NOT NULL AND rental_quote_id IS NULL)
  )
);

-- Enable RLS
ALTER TABLE public.opportunity_quotes ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Allow authenticated users full access (company filtering done at app level)
CREATE POLICY "Users can view opportunity quotes"
ON public.opportunity_quotes FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can insert opportunity quotes"
ON public.opportunity_quotes FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Users can update opportunity quotes"
ON public.opportunity_quotes FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Users can delete opportunity quotes"
ON public.opportunity_quotes FOR DELETE
TO authenticated
USING (true);

-- Index for faster lookups
CREATE INDEX idx_opportunity_quotes_opportunity_id ON public.opportunity_quotes(opportunity_id);
CREATE INDEX idx_opportunity_quotes_rental_quote_id ON public.opportunity_quotes(rental_quote_id);
CREATE INDEX idx_opportunity_quotes_sales_quote_id ON public.opportunity_quotes(sales_quote_id);
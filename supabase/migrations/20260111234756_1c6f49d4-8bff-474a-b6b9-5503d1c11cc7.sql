-- Create website_quote_items table for detailed quote line items
CREATE TABLE public.website_quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL REFERENCES public.website_quotes(id) ON DELETE CASCADE,
  
  -- Service category
  category TEXT NOT NULL CHECK (category IN (
    'sviluppo',
    'hosting',
    'dominio',
    'seo',
    'manutenzione',
    'marketing',
    'grafica',
    'contenuti',
    'formazione',
    'extra'
  )),
  
  -- Item details
  name TEXT NOT NULL,
  description TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  
  -- Pricing
  unit_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurring_period TEXT CHECK (recurring_period IS NULL OR recurring_period IN ('mensile', 'annuale')),
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  
  -- Optional
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create website_service_catalog for predefined services
CREATE TABLE public.website_service_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  
  category TEXT NOT NULL CHECK (category IN (
    'sviluppo',
    'hosting',
    'dominio',
    'seo',
    'manutenzione',
    'marketing',
    'grafica',
    'contenuti',
    'formazione',
    'extra'
  )),
  
  name TEXT NOT NULL,
  description TEXT,
  default_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  recurring_period TEXT CHECK (recurring_period IS NULL OR recurring_period IN ('mensile', 'annuale')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.website_quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_service_catalog ENABLE ROW LEVEL SECURITY;

-- RLS policies for website_quote_items (access through quote's company)
CREATE POLICY "Users can view website quote items through quote"
ON public.website_quote_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.website_quotes wq
    JOIN public.company_memberships cm ON cm.company_id = wq.company_id
    WHERE wq.id = website_quote_items.quote_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert website quote items"
ON public.website_quote_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.website_quotes wq
    JOIN public.company_memberships cm ON cm.company_id = wq.company_id
    WHERE wq.id = website_quote_items.quote_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update website quote items"
ON public.website_quote_items
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.website_quotes wq
    JOIN public.company_memberships cm ON cm.company_id = wq.company_id
    WHERE wq.id = website_quote_items.quote_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete website quote items"
ON public.website_quote_items
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.website_quotes wq
    JOIN public.company_memberships cm ON cm.company_id = wq.company_id
    WHERE wq.id = website_quote_items.quote_id
    AND cm.user_id = auth.uid()
  )
);

-- RLS policies for website_service_catalog
CREATE POLICY "Users can view service catalog for their company"
ON public.website_service_catalog
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.company_id = website_service_catalog.company_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert service catalog items"
ON public.website_service_catalog
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.company_id = website_service_catalog.company_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can update service catalog items"
ON public.website_service_catalog
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.company_id = website_service_catalog.company_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete service catalog items"
ON public.website_service_catalog
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.company_id = website_service_catalog.company_id
    AND cm.user_id = auth.uid()
  )
);

-- Create indexes for performance
CREATE INDEX idx_website_quote_items_quote_id ON public.website_quote_items(quote_id);
CREATE INDEX idx_website_quote_items_category ON public.website_quote_items(category);
CREATE INDEX idx_website_service_catalog_company_id ON public.website_service_catalog(company_id);
CREATE INDEX idx_website_service_catalog_category ON public.website_service_catalog(category);

-- Update trigger for updated_at
CREATE TRIGGER update_website_quote_items_updated_at
BEFORE UPDATE ON public.website_quote_items
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_website_service_catalog_updated_at
BEFORE UPDATE ON public.website_service_catalog
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
-- Create table for quote item templates (independent from quotes)
CREATE TABLE public.website_quote_item_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'altro',
  name TEXT NOT NULL,
  description TEXT,
  unit_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_recurring BOOLEAN DEFAULT false,
  recurring_period TEXT CHECK (recurring_period IN ('mensile', 'annuale')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.website_quote_item_templates ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view templates for their companies"
ON public.website_quote_item_templates
FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create templates for their companies"
ON public.website_quote_item_templates
FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update templates for their companies"
ON public.website_quote_item_templates
FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete templates for their companies"
ON public.website_quote_item_templates
FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_website_quote_item_templates_updated_at
BEFORE UPDATE ON public.website_quote_item_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
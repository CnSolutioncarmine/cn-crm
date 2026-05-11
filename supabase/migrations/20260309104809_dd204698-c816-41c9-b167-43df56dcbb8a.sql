
-- Table for rental quote templates
CREATE TABLE IF NOT EXISTS public.rental_quote_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  template_data JSONB NOT NULL DEFAULT '{}',
  template_items JSONB DEFAULT '[]',
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.rental_quote_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage their company templates" ON public.rental_quote_templates
  FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()))
  WITH CHECK (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- Table for rental quote version history
CREATE TABLE IF NOT EXISTS public.rental_quote_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID REFERENCES public.rental_quotes(id) ON DELETE CASCADE NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  snapshot_data JSONB NOT NULL DEFAULT '{}',
  snapshot_items JSONB DEFAULT '[]',
  changed_by UUID,
  change_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.rental_quote_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view quote versions" ON public.rental_quote_versions
  FOR ALL TO authenticated
  USING (quote_id IN (SELECT id FROM public.rental_quotes WHERE company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())))
  WITH CHECK (quote_id IN (SELECT id FROM public.rental_quotes WHERE company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())));

-- Add source_quote_id to sales_commissions for tracking conversions
ALTER TABLE public.sales_commissions ADD COLUMN IF NOT EXISTS source_quote_id UUID REFERENCES public.rental_quotes(id);

-- Add version tracking to rental_quotes
ALTER TABLE public.rental_quotes ADD COLUMN IF NOT EXISTS current_version INTEGER DEFAULT 1;
ALTER TABLE public.rental_quotes ADD COLUMN IF NOT EXISTS acceptance_token TEXT;
ALTER TABLE public.rental_quotes ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ;
ALTER TABLE public.rental_quotes ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMPTZ;

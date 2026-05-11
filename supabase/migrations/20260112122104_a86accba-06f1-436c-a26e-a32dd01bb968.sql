-- Create company_targets table for annual targets (EBITDA, Revenue, MDC)
CREATE TABLE public.company_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  target_ebitda DECIMAL(12,2),
  target_revenue DECIMAL(12,2),
  target_mdc DECIMAL(12,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, year)
);

-- Enable RLS
ALTER TABLE public.company_targets ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view company targets"
ON public.company_targets FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert company targets"
ON public.company_targets FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update company targets"
ON public.company_targets FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete company targets"
ON public.company_targets FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_company_targets_updated_at
BEFORE UPDATE ON public.company_targets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
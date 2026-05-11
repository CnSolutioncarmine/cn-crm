
-- Table for AI-driven tiered pricing rules
CREATE TABLE public.tiered_pricing_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  tiers_template JSONB NOT NULL DEFAULT '[]'::jsonb,
  min_margin_percent NUMERIC(5,2) DEFAULT 10,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.tiered_pricing_rules ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view tiered pricing rules for their company"
ON public.tiered_pricing_rules FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can manage tiered pricing rules"
ON public.tiered_pricing_rules FOR ALL
USING (public.is_company_admin(auth.uid(), company_id));

-- Trigger for updated_at
CREATE TRIGGER update_tiered_pricing_rules_updated_at
BEFORE UPDATE ON public.tiered_pricing_rules
FOR EACH ROW
EXECUTE FUNCTION public.update_price_list_markup_rules_updated_at();

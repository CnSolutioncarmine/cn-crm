-- Create table for contract default clauses (global templates)
CREATE TABLE public.contract_default_clauses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('included', 'paid')),
  default_enabled BOOLEAN DEFAULT true,
  contract_types TEXT[] DEFAULT '{}',
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.contract_default_clauses ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view clauses of their company"
ON public.contract_default_clauses
FOR SELECT
TO authenticated
USING (company_id IN (
  SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can insert clauses for their company"
ON public.contract_default_clauses
FOR INSERT
TO authenticated
WITH CHECK (company_id IN (
  SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can update clauses of their company"
ON public.contract_default_clauses
FOR UPDATE
TO authenticated
USING (company_id IN (
  SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can delete clauses of their company"
ON public.contract_default_clauses
FOR DELETE
TO authenticated
USING (company_id IN (
  SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
));

-- Trigger for updated_at
CREATE TRIGGER update_contract_default_clauses_updated_at
BEFORE UPDATE ON public.contract_default_clauses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
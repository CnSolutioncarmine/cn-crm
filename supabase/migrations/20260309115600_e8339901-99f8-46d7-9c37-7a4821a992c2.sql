
-- Create sale_cost_breakdown table
CREATE TABLE public.sale_cost_breakdown (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  reference_type TEXT NOT NULL CHECK (reference_type IN ('document', 'contract')),
  reference_id UUID NOT NULL,
  agent_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  product_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  technician_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  vehicle_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  km_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  parts_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  other_cost DECIMAL(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  total_cost DECIMAL(12,2) GENERATED ALWAYS AS (product_cost + technician_cost + vehicle_cost + km_cost + parts_cost + other_cost) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, reference_type, reference_id)
);

-- Enable RLS
ALTER TABLE public.sale_cost_breakdown ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view sale cost breakdowns for their company"
  ON public.sale_cost_breakdown FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert sale cost breakdowns for their company"
  ON public.sale_cost_breakdown FOR INSERT TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update sale cost breakdowns for their company"
  ON public.sale_cost_breakdown FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete sale cost breakdowns for their company"
  ON public.sale_cost_breakdown FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

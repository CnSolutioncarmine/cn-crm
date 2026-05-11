
-- Create consumable specifications table
CREATE TABLE public.consumable_specifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  part_number TEXT NOT NULL,
  consumable_type TEXT NOT NULL DEFAULT 'toner_black',
  color TEXT,
  description TEXT,
  yield_pages INTEGER,
  reference_coverage_percent NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  compatible_models TEXT[] DEFAULT '{}',
  purchase_price NUMERIC(10,2),
  sale_price NUMERIC(10,2),
  supplier TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_consumable_specs_brand ON public.consumable_specifications(brand);
CREATE INDEX idx_consumable_specs_part_number ON public.consumable_specifications(part_number);
CREATE INDEX idx_consumable_specs_company ON public.consumable_specifications(company_id);
CREATE INDEX idx_consumable_specs_type ON public.consumable_specifications(consumable_type);
CREATE UNIQUE INDEX idx_consumable_specs_unique ON public.consumable_specifications(company_id, brand, part_number);

-- Enable RLS
ALTER TABLE public.consumable_specifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view consumables of their company"
ON public.consumable_specifications FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can create consumables for their company"
ON public.consumable_specifications FOR INSERT
TO authenticated
WITH CHECK (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can update consumables of their company"
ON public.consumable_specifications FOR UPDATE
TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can delete consumables of their company"
ON public.consumable_specifications FOR DELETE
TO authenticated
USING (public.user_belongs_to_company(company_id));

-- Trigger for updated_at
CREATE TRIGGER update_consumable_specifications_updated_at
BEFORE UPDATE ON public.consumable_specifications
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

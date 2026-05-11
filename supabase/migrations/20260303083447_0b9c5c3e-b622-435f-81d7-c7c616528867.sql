
-- Create model_accessories table (catalog of optional per model)
CREATE TABLE public.model_accessories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_id UUID NOT NULL REFERENCES public.machine_models(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  description TEXT,
  brand TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  purchase_price NUMERIC,
  list_price NUMERIC,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index on model_id
CREATE INDEX idx_model_accessories_model_id ON public.model_accessories(model_id);
CREATE INDEX idx_model_accessories_company_id ON public.model_accessories(company_id);

-- Enable RLS
ALTER TABLE public.model_accessories ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view model accessories of their company"
  ON public.model_accessories FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert model accessories for their company"
  ON public.model_accessories FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update model accessories of their company"
  ON public.model_accessories FOR UPDATE
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete model accessories of their company"
  ON public.model_accessories FOR DELETE
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Add model_accessory_id FK to machine_accessories
ALTER TABLE public.machine_accessories
  ADD COLUMN model_accessory_id UUID REFERENCES public.model_accessories(id) ON DELETE SET NULL;

-- Updated_at trigger
CREATE TRIGGER update_model_accessories_updated_at
  BEFORE UPDATE ON public.model_accessories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_remote_agents_updated_at();

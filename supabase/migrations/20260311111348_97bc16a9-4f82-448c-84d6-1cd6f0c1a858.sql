
-- Software catalog per model
CREATE TABLE public.model_software (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_id UUID NOT NULL REFERENCES public.machine_models(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'software_other',
  name TEXT NOT NULL,
  vendor TEXT,
  version TEXT,
  license_type TEXT, -- perpetual, subscription, oem, trial, open_source
  license_key TEXT,
  license_expiry DATE,
  seats INTEGER,
  purchase_price NUMERIC,
  annual_cost NUMERIC,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.model_software ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage model_software"
  ON public.model_software
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Index
CREATE INDEX idx_model_software_model_id ON public.model_software(model_id);

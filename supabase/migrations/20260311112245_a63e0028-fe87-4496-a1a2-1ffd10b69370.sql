
CREATE TABLE public.model_specs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_id UUID NOT NULL REFERENCES public.machine_models(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  spec_group TEXT NOT NULL DEFAULT 'Generale',
  spec_key TEXT NOT NULL,
  spec_value TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.model_specs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage model_specs"
  ON public.model_specs
  FOR ALL
  TO authenticated
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())))
  WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE INDEX idx_model_specs_model_id ON public.model_specs(model_id);
CREATE INDEX idx_model_specs_group ON public.model_specs(model_id, spec_group);

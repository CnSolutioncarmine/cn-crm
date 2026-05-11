
CREATE TABLE public.warranties (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  name TEXT NOT NULL,
  description TEXT,
  duration_months INTEGER NOT NULL DEFAULT 12,
  cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  warranty_type TEXT NOT NULL DEFAULT 'standard',
  applicable_model_ids UUID[] DEFAULT '{}',
  applicable_brands TEXT[] DEFAULT '{}',
  applicable_device_types TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.warranties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read warranties" ON public.warranties
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert warranties" ON public.warranties
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update warranties" ON public.warranties
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete warranties" ON public.warranties
  FOR DELETE TO authenticated USING (true);


-- Create carnet_presets table
CREATE TABLE public.carnet_presets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  hours NUMERIC NOT NULL,
  price NUMERIC NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.carnet_presets ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view carnet presets of their company"
ON public.carnet_presets FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert carnet presets for their company"
ON public.carnet_presets FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update carnet presets of their company"
ON public.carnet_presets FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete carnet presets of their company"
ON public.carnet_presets FOR DELETE
USING (public.user_belongs_to_company(auth.uid(), company_id));

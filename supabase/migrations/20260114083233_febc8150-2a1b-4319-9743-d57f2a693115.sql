-- Create storage bucket for machine manuals
INSERT INTO storage.buckets (id, name, public)
VALUES ('machine-manuals', 'machine-manuals', false)
ON CONFLICT (id) DO NOTHING;

-- Create table for machine manuals
CREATE TABLE IF NOT EXISTS public.machine_manuals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  file_type TEXT,
  manual_type TEXT DEFAULT 'general', -- 'general', 'service', 'troubleshooting', 'parts'
  description TEXT,
  -- Parsed content for AI analysis
  parsed_content TEXT,
  is_parsed BOOLEAN DEFAULT false,
  parsed_at TIMESTAMP WITH TIME ZONE,
  uploaded_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.machine_manuals ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view manuals in their company"
  ON public.machine_manuals
  FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can upload manuals in their company"
  ON public.machine_manuals
  FOR INSERT
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update manuals in their company"
  ON public.machine_manuals
  FOR UPDATE
  USING (
    company_id IN (
      SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete manuals in their company"
  ON public.machine_manuals
  FOR DELETE
  USING (
    company_id IN (
      SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
    )
  );

-- Storage policies for machine-manuals bucket
CREATE POLICY "Users can view machine manuals"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'machine-manuals');

CREATE POLICY "Authenticated users can upload machine manuals"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'machine-manuals' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update machine manuals"
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'machine-manuals' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete machine manuals"
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'machine-manuals' AND auth.role() = 'authenticated');

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_machine_manuals_machine_id ON public.machine_manuals(machine_id);
CREATE INDEX IF NOT EXISTS idx_machine_manuals_company_id ON public.machine_manuals(company_id);

-- Trigger for updated_at
CREATE TRIGGER update_machine_manuals_updated_at
  BEFORE UPDATE ON public.machine_manuals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Table for downloadable tools in KB
CREATE TABLE public.kb_tools (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  name TEXT NOT NULL,
  description TEXT,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size BIGINT,
  file_type TEXT,
  category TEXT,
  download_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.kb_tools ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view tools from their company"
  ON public.kb_tools FOR SELECT
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage tools"
  ON public.kb_tools FOR ALL
  USING (public.is_company_admin(auth.uid(), company_id));

-- Storage bucket for tool files
INSERT INTO storage.buckets (id, name, public) VALUES ('kb-tools', 'kb-tools', true);

CREATE POLICY "Authenticated users can read tool files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'kb-tools');

CREATE POLICY "Admins can upload tool files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'kb-tools');

CREATE POLICY "Admins can delete tool files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'kb-tools');

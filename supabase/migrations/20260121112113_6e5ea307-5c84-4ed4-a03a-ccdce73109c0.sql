-- Create storage bucket for model documents (manuals, exploded views, etc.)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'model-documents',
  'model-documents',
  true,
  52428800, -- 50MB
  ARRAY['application/pdf', 'application/zip', 'application/x-zip-compressed', 'image/jpeg', 'image/png', 'image/webp', 'text/csv']
) ON CONFLICT (id) DO NOTHING;

-- RLS policies for model-documents bucket
CREATE POLICY "Authenticated users can upload model documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'model-documents');

CREATE POLICY "Authenticated users can view model documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'model-documents');

CREATE POLICY "Authenticated users can delete model documents"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'model-documents');

CREATE POLICY "Authenticated users can update model documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'model-documents');

-- Create table for exploded views (esplosi)
CREATE TABLE public.model_exploded_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_id UUID NOT NULL REFERENCES public.machine_models(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT, -- 'image' or 'pdf'
  file_size INTEGER,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.model_exploded_views ENABLE ROW LEVEL SECURITY;

-- RLS policies for exploded views
CREATE POLICY "Users can view exploded views of their company"
ON public.model_exploded_views FOR SELECT
TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert exploded views for their company"
ON public.model_exploded_views FOR INSERT
TO authenticated
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update exploded views of their company"
ON public.model_exploded_views FOR UPDATE
TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete exploded views of their company"
ON public.model_exploded_views FOR DELETE
TO authenticated
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Create index for performance
CREATE INDEX idx_model_exploded_views_model_id ON public.model_exploded_views(model_id);

-- Create trigger for updated_at
CREATE TRIGGER update_model_exploded_views_updated_at
BEFORE UPDATE ON public.model_exploded_views
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
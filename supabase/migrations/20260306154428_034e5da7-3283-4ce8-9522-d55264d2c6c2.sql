
-- Add upload token columns to sales_commissions
ALTER TABLE public.sales_commissions 
ADD COLUMN IF NOT EXISTS upload_token TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS upload_token_expires_at TIMESTAMPTZ;

-- Create commission_attachments table
CREATE TABLE public.commission_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES public.sales_commissions(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'altro',
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size BIGINT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create index
CREATE INDEX idx_commission_attachments_commission_id ON public.commission_attachments(commission_id);

-- RLS
ALTER TABLE public.commission_attachments ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read attachments for their company's commissions
CREATE POLICY "Users can view commission attachments for their company"
ON public.commission_attachments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_attachments.commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  )
);

-- Authenticated users can delete attachments for their company's commissions
CREATE POLICY "Users can delete commission attachments for their company"
ON public.commission_attachments FOR DELETE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_attachments.commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  )
);

-- Allow anon inserts (for public upload page via token validation in edge function)
CREATE POLICY "Anyone can insert commission attachments"
ON public.commission_attachments FOR INSERT TO anon, authenticated
WITH CHECK (true);

-- Security definer function to validate upload token and get commission info
CREATE OR REPLACE FUNCTION public.validate_commission_upload_token(p_token TEXT)
RETURNS TABLE (
  commission_id UUID,
  commission_number TEXT,
  ragione_sociale TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, commission_number, ragione_sociale
  FROM public.sales_commissions
  WHERE upload_token = p_token
    AND upload_token_expires_at > now()
  LIMIT 1;
$$;

-- Storage bucket for commission attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('commission-attachments', 'commission-attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: allow anyone to upload (public upload page)
CREATE POLICY "Anyone can upload commission attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'commission-attachments');

-- Allow public read
CREATE POLICY "Anyone can read commission attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'commission-attachments');

-- Allow authenticated users to delete
CREATE POLICY "Authenticated users can delete commission attachments"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'commission-attachments');

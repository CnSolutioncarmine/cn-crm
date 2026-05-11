-- Add columns for identity document and signed contract URLs
ALTER TABLE public.contract_signatures 
ADD COLUMN IF NOT EXISTS identity_document_url TEXT,
ADD COLUMN IF NOT EXISTS signed_contract_url TEXT;

-- Add RLS policies for storage bucket to allow public uploads (for unauthenticated signature flow)
CREATE POLICY "Allow public upload to contract-attachments"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'contract-attachments');

CREATE POLICY "Allow public read from contract-attachments"  
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'contract-attachments');

-- Allow public update for contract-attachments (needed to overwrite files)
CREATE POLICY "Allow public update contract-attachments"
ON storage.objects FOR UPDATE
TO public
USING (bucket_id = 'contract-attachments');

COMMENT ON COLUMN public.contract_signatures.identity_document_url IS 'URL del documento di identità caricato dal firmatario';
COMMENT ON COLUMN public.contract_signatures.signed_contract_url IS 'URL del PDF del contratto firmato con audit trail';
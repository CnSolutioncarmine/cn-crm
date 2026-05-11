-- Contract attachments table
CREATE TABLE public.contract_attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  description TEXT,
  visible_to_customer BOOLEAN DEFAULT false,
  uploaded_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Client attachments table
CREATE TABLE public.client_attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  description TEXT,
  category TEXT DEFAULT 'generale',
  uploaded_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Contract signatures table for digital signing
CREATE TABLE public.contract_signatures (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  signer_name TEXT NOT NULL,
  signer_email TEXT NOT NULL,
  signer_role TEXT DEFAULT 'cliente',
  signature_data TEXT,
  signed_at TIMESTAMPTZ,
  ip_address TEXT,
  user_agent TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'signed', 'rejected', 'expired')),
  token TEXT UNIQUE NOT NULL,
  token_expires_at TIMESTAMPTZ NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Add signature columns to contracts table
ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS signature_required BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS signature_status TEXT DEFAULT 'none' CHECK (signature_status IN ('none', 'pending', 'signed')),
ADD COLUMN IF NOT EXISTS signed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS signed_by_name TEXT,
ADD COLUMN IF NOT EXISTS signed_pdf_url TEXT;

-- Enable RLS
ALTER TABLE public.contract_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_signatures ENABLE ROW LEVEL SECURITY;

-- RLS Policies for contract_attachments
CREATE POLICY "Users can view contract attachments for their company"
ON public.contract_attachments FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert contract attachments for their company"
ON public.contract_attachments FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update contract attachments for their company"
ON public.contract_attachments FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete contract attachments for their company"
ON public.contract_attachments FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- Customers can view visible attachments
CREATE POLICY "Customers can view visible contract attachments"
ON public.contract_attachments FOR SELECT
USING (
  visible_to_customer = true
  AND EXISTS (
    SELECT 1 FROM public.contracts c
    JOIN public.customer_users cu ON cu.client_id = c.client_id
    WHERE c.id = contract_attachments.contract_id
    AND cu.user_id = auth.uid()
  )
);

-- RLS Policies for client_attachments
CREATE POLICY "Users can view client attachments for their company"
ON public.client_attachments FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert client attachments for their company"
ON public.client_attachments FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update client attachments for their company"
ON public.client_attachments FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete client attachments for their company"
ON public.client_attachments FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- RLS Policies for contract_signatures
CREATE POLICY "Users can view signatures for their company"
ON public.contract_signatures FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert signatures for their company"
ON public.contract_signatures FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update signatures for their company"
ON public.contract_signatures FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete signatures for their company"
ON public.contract_signatures FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- Customers can view and update their own pending signatures
CREATE POLICY "Customers can view own signatures"
ON public.contract_signatures FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.customer_users cu
    WHERE cu.user_id = auth.uid()
    AND cu.email = contract_signatures.signer_email
  )
);

CREATE POLICY "Customers can update own pending signatures"
ON public.contract_signatures FOR UPDATE
USING (
  status = 'pending'
  AND EXISTS (
    SELECT 1 FROM public.customer_users cu
    WHERE cu.user_id = auth.uid()
    AND cu.email = contract_signatures.signer_email
  )
);

-- Public access for signature by token (for signing page)
CREATE POLICY "Anyone can view signature by valid token"
ON public.contract_signatures FOR SELECT
USING (
  token IS NOT NULL 
  AND token_expires_at > now()
  AND status = 'pending'
);

-- Create indexes
CREATE INDEX idx_contract_attachments_contract ON public.contract_attachments(contract_id);
CREATE INDEX idx_contract_attachments_company ON public.contract_attachments(company_id);
CREATE INDEX idx_client_attachments_client ON public.client_attachments(client_id);
CREATE INDEX idx_client_attachments_company ON public.client_attachments(company_id);
CREATE INDEX idx_contract_signatures_contract ON public.contract_signatures(contract_id);
CREATE INDEX idx_contract_signatures_token ON public.contract_signatures(token);
CREATE INDEX idx_contract_signatures_status ON public.contract_signatures(status);

-- Storage bucket for attachments
INSERT INTO storage.buckets (id, name, public) 
VALUES ('contract-attachments', 'contract-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Users can upload contract attachments"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'contract-attachments'
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Users can view contract attachments"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'contract-attachments'
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Users can delete contract attachments"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'contract-attachments'
  AND auth.uid() IS NOT NULL
);

-- 1. Add new ticket status enum values
ALTER TYPE public.ticket_status ADD VALUE IF NOT EXISTS 'in_attesa_approvazione_extra';
ALTER TYPE public.ticket_status ADD VALUE IF NOT EXISTS 'extra_approvati';
ALTER TYPE public.ticket_status ADD VALUE IF NOT EXISTS 'extra_rifiutati';

-- 2. Create ticket_report_signatures table
CREATE TABLE public.ticket_report_signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  signature_type text NOT NULL CHECK (signature_type IN ('presa_visione', 'approvazione_extra')),
  signer_name text NOT NULL,
  signer_role text,
  signer_contact text,
  otp_method text CHECK (otp_method IN ('email', 'whatsapp')),
  otp_code text,
  otp_expires_at timestamptz,
  otp_verified_at timestamptz,
  attestation_text text,
  attestation_accepted boolean DEFAULT false,
  ip_address text,
  user_agent text,
  document_hash text,
  pdf_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'expired')),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ticket_report_signatures ENABLE ROW LEVEL SECURITY;

-- RLS policies for company membership
CREATE POLICY "Users can view their company report signatures"
ON public.ticket_report_signatures FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert report signatures for their company"
ON public.ticket_report_signatures FOR INSERT
TO authenticated
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update their company report signatures"
ON public.ticket_report_signatures FOR UPDATE
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Index for fast lookups
CREATE INDEX idx_ticket_report_signatures_ticket ON public.ticket_report_signatures(ticket_id);
CREATE INDEX idx_ticket_report_signatures_company ON public.ticket_report_signatures(company_id);

-- 3. Add economic referent fields to clients
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS economic_referent_name text,
  ADD COLUMN IF NOT EXISTS economic_referent_email text,
  ADD COLUMN IF NOT EXISTS economic_referent_phone text,
  ADD COLUMN IF NOT EXISTS economic_referent_otp_channel text DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS economic_referent_secondary_name text,
  ADD COLUMN IF NOT EXISTS economic_referent_secondary_email text,
  ADD COLUMN IF NOT EXISTS economic_referent_secondary_phone text;

-- 4. Add extra flags to ticket_materials
ALTER TABLE public.ticket_materials
  ADD COLUMN IF NOT EXISTS is_extra boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS extra_type text;

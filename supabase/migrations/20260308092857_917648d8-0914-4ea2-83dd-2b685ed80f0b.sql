
-- Table for commission signature tokens
CREATE TABLE public.commission_signature_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES public.sales_commissions(id) ON DELETE CASCADE,
  token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  signer_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'signed', 'expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  signed_at TIMESTAMPTZ,
  ip_address TEXT,
  device_info TEXT,
  document_hash TEXT,
  company_id UUID REFERENCES public.companies(id)
);

-- Index for token lookup
CREATE INDEX idx_commission_sign_tokens_token ON public.commission_signature_tokens(token);
CREATE INDEX idx_commission_sign_tokens_commission ON public.commission_signature_tokens(commission_id);

-- Enable RLS
ALTER TABLE public.commission_signature_tokens ENABLE ROW LEVEL SECURITY;

-- Policy: authenticated users can manage tokens for their company
CREATE POLICY "Users can manage commission sign tokens for their company"
  ON public.commission_signature_tokens
  FOR ALL
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- Policy: allow public read by token (for the signing page)
CREATE POLICY "Public can read by token"
  ON public.commission_signature_tokens
  FOR SELECT
  TO anon
  USING (true);

-- Security definer function to validate token and get commission data
CREATE OR REPLACE FUNCTION public.validate_commission_sign_token(p_token UUID)
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_token_record RECORD;
  v_commission RECORD;
  v_lines JSON;
  v_result JSON;
BEGIN
  -- Find valid token
  SELECT * INTO v_token_record
  FROM public.commission_signature_tokens
  WHERE token = p_token
    AND status = 'pending'
    AND expires_at > now();

  IF NOT FOUND THEN
    RETURN json_build_object('valid', false, 'error', 'Token non valido o scaduto');
  END IF;

  -- Get commission data
  SELECT * INTO v_commission
  FROM public.sales_commissions
  WHERE id = v_token_record.commission_id;

  IF NOT FOUND THEN
    RETURN json_build_object('valid', false, 'error', 'Commissione non trovata');
  END IF;

  -- Get commission lines
  SELECT json_agg(row_to_json(cl)) INTO v_lines
  FROM public.commission_lines cl
  WHERE cl.commission_id = v_commission.id;

  RETURN json_build_object(
    'valid', true,
    'token_id', v_token_record.id,
    'commission_id', v_commission.id,
    'commission_number', v_commission.commission_number,
    'ragione_sociale', v_commission.ragione_sociale,
    'referente', v_commission.referente,
    'email', v_commission.email,
    'telefono', v_commission.telefono,
    'partita_iva', v_commission.partita_iva,
    'sede_legale_via', v_commission.sede_legale_via,
    'sede_legale_citta', v_commission.sede_legale_citta,
    'sede_legale_prov', v_commission.sede_legale_prov,
    'sede_legale_cap', v_commission.sede_legale_cap,
    'copie_bw_incluse', v_commission.copie_bw_incluse,
    'copie_colore_incluse', v_commission.copie_colore_incluse,
    'eccedenza_bw', v_commission.eccedenza_bw,
    'eccedenza_colore', v_commission.eccedenza_colore,
    'note', v_commission.note,
    'contatore_unico', v_commission.contatore_unico,
    'signer_email', v_token_record.signer_email,
    'lines', COALESCE(v_lines, '[]'::json),
    'status', v_commission.status
  );
END;
$$;

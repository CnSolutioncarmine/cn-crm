
-- Table for OTP codes
CREATE TABLE public.commission_otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id uuid REFERENCES public.sales_commissions(id) ON DELETE CASCADE NOT NULL,
  email text NOT NULL,
  otp_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  verified_at timestamptz,
  ip_address text,
  device_info text
);

ALTER TABLE public.commission_otp_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage OTP codes for their commissions"
  ON public.commission_otp_codes
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sales_commissions sc
      WHERE sc.id = commission_otp_codes.commission_id
      AND sc.company_id IN (
        SELECT company_id FROM public.employees WHERE user_id = auth.uid()
      )
    )
  );

-- Allow anonymous access for OTP verification (public signing page)
CREATE POLICY "Anyone can verify OTP"
  ON public.commission_otp_codes
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Add OTP signature fields to sales_commissions
ALTER TABLE public.sales_commissions
  ADD COLUMN IF NOT EXISTS otp_verified boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS otp_email text,
  ADD COLUMN IF NOT EXISTS document_hash text;

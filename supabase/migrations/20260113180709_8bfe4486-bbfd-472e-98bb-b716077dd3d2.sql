-- Add signer_phone and otp_method columns to contract_signatures
ALTER TABLE contract_signatures 
ADD COLUMN IF NOT EXISTS signer_phone TEXT,
ADD COLUMN IF NOT EXISTS otp_method TEXT DEFAULT 'email';

-- Create signature_activity_log table for tracking all signature actions
CREATE TABLE IF NOT EXISTS signature_activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES contract_signatures(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  method TEXT,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on signature_activity_log
ALTER TABLE signature_activity_log ENABLE ROW LEVEL SECURITY;

-- Create policy for authenticated users to view logs
CREATE POLICY "Users can view signature activity logs"
ON signature_activity_log
FOR SELECT
USING (true);

-- Create policy for inserting logs (public access for signature page)
CREATE POLICY "Anyone can insert signature activity logs"
ON signature_activity_log
FOR INSERT
WITH CHECK (true);

-- Create index for faster queries by signature_id
CREATE INDEX IF NOT EXISTS idx_signature_activity_log_signature_id 
ON signature_activity_log(signature_id);

-- Add WhatsApp settings to app_settings
INSERT INTO app_settings (key, value, description) VALUES
  ('whatsapp_enabled', 'false', 'Abilita OTP via WhatsApp per la firma dei contratti'),
  ('whatsapp_token', '', 'Token di accesso Meta Graph API per WhatsApp Business'),
  ('whatsapp_phone_number_id', '', 'ID del numero di telefono WhatsApp Business')
ON CONFLICT (key) DO NOTHING;
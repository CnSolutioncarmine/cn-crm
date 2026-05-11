-- Add new columns for OTP, email tracking, and reminders
ALTER TABLE public.contract_signatures 
ADD COLUMN IF NOT EXISTS reminder_sent_3d BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_sent_1d BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS otp_code TEXT,
ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS signature_method TEXT DEFAULT 'graphic';

-- Add comment for documentation
COMMENT ON COLUMN public.contract_signatures.reminder_sent_3d IS 'Reminder sent 3 days before expiration';
COMMENT ON COLUMN public.contract_signatures.reminder_sent_1d IS 'Reminder sent 1 day before expiration';
COMMENT ON COLUMN public.contract_signatures.email_sent_at IS 'When the initial signature request email was sent';
COMMENT ON COLUMN public.contract_signatures.otp_code IS 'Hashed OTP code for signature verification';
COMMENT ON COLUMN public.contract_signatures.otp_expires_at IS 'When the OTP code expires';
COMMENT ON COLUMN public.contract_signatures.signature_method IS 'Method used: graphic or otp';
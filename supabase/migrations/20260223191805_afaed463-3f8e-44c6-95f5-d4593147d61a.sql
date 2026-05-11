
-- Add close OTP fields to tickets table
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS close_otp_code text,
  ADD COLUMN IF NOT EXISTS close_otp_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS close_otp_verified_at timestamptz;

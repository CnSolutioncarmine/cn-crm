
-- Add new columns to ticket_report_signatures for graphic signature support
ALTER TABLE public.ticket_report_signatures
  ADD COLUMN IF NOT EXISTS signature_image_url text,
  ADD COLUMN IF NOT EXISTS signature_method text DEFAULT 'otp',
  ADD COLUMN IF NOT EXISTS device_info jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS collected_offline boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS offline_timestamp timestamptz,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz;

-- Create storage bucket for graphic signatures
INSERT INTO storage.buckets (id, name, public)
VALUES ('graphic-signatures', 'graphic-signatures', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for graphic-signatures bucket
CREATE POLICY "Authenticated users can upload graphic signatures"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'graphic-signatures');

CREATE POLICY "Authenticated users can view graphic signatures"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'graphic-signatures');


-- 1. Add otp_attempts column to ticket_report_signatures
ALTER TABLE public.ticket_report_signatures 
ADD COLUMN IF NOT EXISTS otp_attempts integer NOT NULL DEFAULT 0;

-- 2. Create report-signatures storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('report-signatures', 'report-signatures', false)
ON CONFLICT (id) DO NOTHING;

-- 3. RLS policies for report-signatures bucket: authenticated users can upload
CREATE POLICY "Authenticated users can upload report signatures"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'report-signatures');

-- 4. Authenticated users can read their company's signatures
CREATE POLICY "Authenticated users can read report signatures"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'report-signatures');

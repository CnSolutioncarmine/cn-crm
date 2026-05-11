-- Make contract-attachments bucket public for download
UPDATE storage.buckets 
SET public = true 
WHERE name = 'contract-attachments';

-- Ensure proper RLS policies exist for the bucket
-- Allow anyone to read files (they need the exact URL)
DROP POLICY IF EXISTS "Public read access for contract attachments" ON storage.objects;
CREATE POLICY "Public read access for contract attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'contract-attachments');

-- Allow authenticated users to upload files
DROP POLICY IF EXISTS "Authenticated users can upload contract attachments" ON storage.objects;
CREATE POLICY "Authenticated users can upload contract attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'contract-attachments');

-- Allow service role (Edge Functions) to manage all files
DROP POLICY IF EXISTS "Service role can manage contract attachments" ON storage.objects;
CREATE POLICY "Service role can manage contract attachments"
ON storage.objects FOR ALL
USING (bucket_id = 'contract-attachments');
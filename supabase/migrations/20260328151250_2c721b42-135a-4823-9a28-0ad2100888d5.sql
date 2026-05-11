CREATE POLICY "Authenticated users can upload commission attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'commission-attachments');

CREATE POLICY "Authenticated users can update commission attachments"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'commission-attachments')
WITH CHECK (bucket_id = 'commission-attachments');
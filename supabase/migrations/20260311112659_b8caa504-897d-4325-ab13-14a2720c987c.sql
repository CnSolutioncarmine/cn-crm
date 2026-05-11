
-- Create model-images storage bucket (public for display)
INSERT INTO storage.buckets (id, name, public)
VALUES ('model-images', 'model-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to model-images
CREATE POLICY "Authenticated users can upload model images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'model-images');

-- Allow authenticated users to update model images
CREATE POLICY "Authenticated users can update model images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'model-images');

-- Allow authenticated users to delete model images
CREATE POLICY "Authenticated users can delete model images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'model-images');

-- Allow public read access for model images
CREATE POLICY "Public read access for model images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'model-images');

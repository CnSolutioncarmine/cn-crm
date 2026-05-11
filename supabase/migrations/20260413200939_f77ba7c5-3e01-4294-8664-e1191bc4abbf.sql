
-- Create storage bucket for agent downloads (public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('agent-releases', 'agent-releases', true)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to agent releases
CREATE POLICY "Public read access to agent releases"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'agent-releases');

-- Only authenticated users can upload agent releases
CREATE POLICY "Authenticated users can upload agent releases"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'agent-releases');

-- Only authenticated users can update agent releases
CREATE POLICY "Authenticated users can update agent releases"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'agent-releases');

-- Only authenticated users can delete agent releases
CREATE POLICY "Authenticated users can delete agent releases"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'agent-releases');

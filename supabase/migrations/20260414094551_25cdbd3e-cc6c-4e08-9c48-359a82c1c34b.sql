
-- Allow public read access to agent-releases bucket
CREATE POLICY "Public read access for agent-releases"
ON storage.objects FOR SELECT
USING (bucket_id = 'agent-releases');

-- Allow upload with anon key (for build script)
CREATE POLICY "Anon upload to agent-releases"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'agent-releases');

-- Allow upsert (overwrite latest)
CREATE POLICY "Anon update agent-releases"
ON storage.objects FOR UPDATE
USING (bucket_id = 'agent-releases');

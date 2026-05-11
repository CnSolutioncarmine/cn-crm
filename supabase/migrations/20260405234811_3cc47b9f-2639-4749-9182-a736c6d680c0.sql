
INSERT INTO storage.buckets (id, name, public) VALUES ('agent-downloads', 'agent-downloads', true);

CREATE POLICY "Anyone can download agent installers"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'agent-downloads');

CREATE POLICY "Authenticated users can upload agent installers"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'agent-downloads');

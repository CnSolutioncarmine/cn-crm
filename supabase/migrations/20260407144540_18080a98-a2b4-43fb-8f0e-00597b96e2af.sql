INSERT INTO storage.buckets (id, name, public) VALUES ('agent-downloads', 'agent-downloads', true) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow public read access on agent-downloads" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'agent-downloads');


-- Set existing latest to false
UPDATE agent_versions SET is_latest = false WHERE channel = 'stable' AND is_latest = true;

-- Insert v4.3.3
INSERT INTO agent_versions (version, channel, is_latest, download_url, checksum_sha256, file_size_bytes, release_notes)
VALUES (
  '4.3.3',
  'stable',
  true,
  'https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/agent-releases/CN-Agent-Setup-4.3.3.exe',
  '957f6ceaf24fa0b76515daae16a8cc5eb1b5383386fcac057df20732f203109d',
  82310209,
  'v4.3.3 - Fix connessione MQTT (configure prima di connect), ottimizzazione scraping HTTP (timeout 5s, max 15s per device), riduzione path TopAccess a 5 essenziali'
);

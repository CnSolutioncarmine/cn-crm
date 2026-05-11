
UPDATE public.agent_versions SET is_latest = false WHERE channel = 'stable' AND is_latest = true;

INSERT INTO public.agent_versions (version, channel, is_latest, download_url, checksum_sha256, file_size_bytes, release_notes)
VALUES (
  '4.3.0',
  'stable',
  true,
  'https://rfkvdqxtgozshtmypwis.supabase.co/storage/v1/object/public/agent-releases/CN-Agent-Setup-4.3.0.exe',
  '881b151f258ca1d3dacaa2fc2dbea67cb1c4c4d6915b0f99d021d37811f20424',
  82559089,
  'v4.3.0 - Supporto MQTT con broker esterno (HiveMQ Cloud TLS), strategia Dual-Write MQTT+HTTP, comando remoto agent-mqtt-test, miglioramenti stabilità e reconnect automatico'
);

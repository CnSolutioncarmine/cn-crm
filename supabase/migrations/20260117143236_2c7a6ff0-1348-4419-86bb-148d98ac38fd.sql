-- Add MPS settings to app_settings
INSERT INTO public.app_settings (key, value, description) VALUES
  ('mps_sync_interval_minutes', '30', 'Intervallo di sincronizzazione MPS in minuti'),
  ('mps_client_id', '', 'MPS Monitor Client ID'),
  ('mps_client_secret', '', 'MPS Monitor Client Secret (encrypted)'),
  ('mps_username', '', 'MPS Monitor Username'),
  ('mps_password', '', 'MPS Monitor Password (encrypted)'),
  ('mps_dealer_id', '', 'MPS Monitor Dealer ID'),
  ('mps_dealer_code', '', 'MPS Monitor Dealer Code'),
  ('mps_enabled', 'true', 'Abilita/disabilita sincronizzazione automatica MPS')
ON CONFLICT (key) DO NOTHING;

-- Add sync_interval_minutes to mps_sync_schedule
ALTER TABLE public.mps_sync_schedule 
ADD COLUMN IF NOT EXISTS sync_interval_minutes integer DEFAULT 30;
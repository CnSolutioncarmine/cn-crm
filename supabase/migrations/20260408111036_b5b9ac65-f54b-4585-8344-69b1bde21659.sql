
ALTER TABLE public.machine_network_config
  ADD COLUMN IF NOT EXISTS device_default_user TEXT,
  ADD COLUMN IF NOT EXISTS device_default_password TEXT,
  ADD COLUMN IF NOT EXISTS device_changed_user TEXT,
  ADD COLUMN IF NOT EXISTS device_changed_password TEXT;

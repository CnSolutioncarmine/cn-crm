ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS firmware_version text,
  ADD COLUMN IF NOT EXISTS device_info_extended jsonb;

COMMENT ON COLUMN public.mps_device_cache.firmware_version IS 'Versione firmware estratta via scraping web (TopAccess / EWS / equivalenti).';
COMMENT ON COLUMN public.mps_device_cache.device_info_extended IS 'Info estese device dallo scraping web: location, contact, asset, install_date, ecc.';
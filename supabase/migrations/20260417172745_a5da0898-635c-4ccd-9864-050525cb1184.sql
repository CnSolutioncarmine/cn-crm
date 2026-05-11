ALTER TABLE public.mps_device_cache 
ADD COLUMN IF NOT EXISTS coverage_source TEXT;

COMMENT ON COLUMN public.mps_device_cache.coverage_source IS 'Origine del dato di copertura: mps_monitor (reale da API) o cn_agent_estimated (stimata da delta toner/pagine)';
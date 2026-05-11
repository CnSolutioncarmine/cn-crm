ALTER TABLE public.mps_device_cache 
ADD COLUMN IF NOT EXISTS extended_telemetry JSONB DEFAULT NULL;
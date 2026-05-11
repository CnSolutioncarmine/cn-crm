ALTER TABLE public.machine_models ADD COLUMN IF NOT EXISTS device_type text NOT NULL DEFAULT 'printing';

-- Update existing categories to have correct device_type
UPDATE public.machine_models SET device_type = 'printing' WHERE machine_category IN ('stampante', 'multifunzione', 'plotter', 'scanner', 'fax') OR device_type IS NULL;
UPDATE public.machine_models SET device_type = 'computing' WHERE machine_category IN ('computer', 'server');

-- Also update machines table category type to allow new values (it's just text, no enum constraint)
COMMENT ON COLUMN public.machine_models.device_type IS 'Macro device type: printing, computing, networking, other';
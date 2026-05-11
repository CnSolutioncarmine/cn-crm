
ALTER TABLE public.quote_included_services
ADD COLUMN device_types text[] DEFAULT NULL;

COMMENT ON COLUMN public.quote_included_services.device_types IS 'Filter by machine_models.device_type (printing, computing, networking, other). NULL means all types.';

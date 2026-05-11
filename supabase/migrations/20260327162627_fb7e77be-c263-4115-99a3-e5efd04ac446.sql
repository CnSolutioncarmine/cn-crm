ALTER TABLE public.quote_included_services 
ADD COLUMN default_included_categories text[] DEFAULT '{}'::text[];

-- Migrate existing data: if default_included is true and device_types exist, copy them
UPDATE public.quote_included_services 
SET default_included_categories = device_types 
WHERE default_included = true AND device_types IS NOT NULL AND array_length(device_types, 1) > 0;

-- If default_included is true but no device_types (applies to all), set a special marker
UPDATE public.quote_included_services 
SET default_included_categories = ARRAY['printing','computing','networking','other'] 
WHERE default_included = true AND (device_types IS NULL OR array_length(device_types, 1) IS NULL);
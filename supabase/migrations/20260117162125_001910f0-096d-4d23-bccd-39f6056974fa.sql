-- Add latitude and longitude to client_locations for geocoding
ALTER TABLE public.client_locations 
ADD COLUMN IF NOT EXISTS latitude double precision,
ADD COLUMN IF NOT EXISTS longitude double precision;

-- Add latitude and longitude to machines for specific machine locations
ALTER TABLE public.machines 
ADD COLUMN IF NOT EXISTS latitude double precision,
ADD COLUMN IF NOT EXISTS longitude double precision;

-- Create index for geospatial queries
CREATE INDEX IF NOT EXISTS idx_client_locations_geo ON public.client_locations (latitude, longitude) WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_machines_geo ON public.machines (latitude, longitude) WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.client_locations.latitude IS 'GPS latitude coordinate for mapping';
COMMENT ON COLUMN public.client_locations.longitude IS 'GPS longitude coordinate for mapping';
COMMENT ON COLUMN public.machines.latitude IS 'GPS latitude coordinate for mapping (overrides client_location)';
COMMENT ON COLUMN public.machines.longitude IS 'GPS longitude coordinate for mapping (overrides client_location)';
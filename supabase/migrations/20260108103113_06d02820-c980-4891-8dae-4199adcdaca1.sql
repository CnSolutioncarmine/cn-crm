-- Create client_locations table for storing multiple locations per client
CREATE TABLE IF NOT EXISTS public.client_locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  location_code VARCHAR(20),
  location_name VARCHAR(255),
  location_type VARCHAR(100),
  is_primary BOOLEAN DEFAULT false,
  address VARCHAR(500),
  city VARCHAR(100),
  postal_code VARCHAR(20),
  province VARCHAR(10),
  phone VARCHAR(50),
  phone2 VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.client_locations ENABLE ROW LEVEL SECURITY;

-- RLS policies for company members
CREATE POLICY "Company members can view client locations"
ON public.client_locations
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM clients c
    JOIN company_memberships cm ON cm.company_id = c.company_id
    WHERE c.id = client_locations.client_id
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Company members can manage client locations"
ON public.client_locations
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM clients c
    JOIN company_memberships cm ON cm.company_id = c.company_id
    WHERE c.id = client_locations.client_id
    AND cm.user_id = auth.uid()
    AND cm.role IN ('owner', 'admin')
  )
);

-- Add legacy_code to clients for mapping
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS legacy_code VARCHAR(20);

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_clients_legacy_code ON public.clients(legacy_code);
CREATE INDEX IF NOT EXISTS idx_client_locations_client_id ON public.client_locations(client_id);
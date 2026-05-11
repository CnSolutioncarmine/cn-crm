ALTER TABLE public.machines 
ADD COLUMN client_location_id UUID REFERENCES public.client_locations(id) ON DELETE SET NULL;
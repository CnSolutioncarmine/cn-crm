
-- Add client_location_id to tickets table
ALTER TABLE public.tickets ADD COLUMN client_location_id UUID REFERENCES public.client_locations(id) ON DELETE SET NULL;

-- Add index for performance
CREATE INDEX idx_tickets_client_location_id ON public.tickets(client_location_id);

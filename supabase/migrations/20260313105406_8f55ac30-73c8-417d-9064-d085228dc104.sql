
-- Add ERP destination tracking fields to client_locations
ALTER TABLE public.client_locations 
  ADD COLUMN IF NOT EXISTS erp_destination_code integer,
  ADD COLUMN IF NOT EXISTS erp_last_sync_at timestamptz,
  ADD COLUMN IF NOT EXISTS erp_conto integer;

-- Create unique index for deduplication during sync
CREATE UNIQUE INDEX IF NOT EXISTS idx_client_locations_erp_dest 
  ON public.client_locations (client_id, erp_destination_code) 
  WHERE erp_destination_code IS NOT NULL;

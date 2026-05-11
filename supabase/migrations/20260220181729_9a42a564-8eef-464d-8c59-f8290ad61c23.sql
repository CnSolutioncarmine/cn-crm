
-- Add carnet-specific fields to contracts table
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_name text;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_alert_threshold numeric DEFAULT 1;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_allow_negative boolean DEFAULT false;
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_priority_rule text DEFAULT 'fifo_date';
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_activity_types text[];
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_validity_months integer;

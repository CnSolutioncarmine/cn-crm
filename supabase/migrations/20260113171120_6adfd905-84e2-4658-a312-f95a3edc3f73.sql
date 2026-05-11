-- Add notification threshold columns to contracts table
ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS excess_notification_threshold_bw INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS excess_notification_threshold_color INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS excess_notification_enabled BOOLEAN DEFAULT false;
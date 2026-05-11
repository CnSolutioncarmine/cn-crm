-- Add absolute_threshold column to copy_counter_groups
ALTER TABLE public.copy_counter_groups 
ADD COLUMN absolute_threshold integer DEFAULT 0;

-- Add comment
COMMENT ON COLUMN public.copy_counter_groups.absolute_threshold IS 'Soglia assoluta di copie per il gruppo contatore. Usato quando threshold_type = absolute';

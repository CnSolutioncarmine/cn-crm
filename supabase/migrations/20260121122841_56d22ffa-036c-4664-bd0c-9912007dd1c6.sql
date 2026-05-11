-- Add lifecycle_jobs column to model_wear_components table
ALTER TABLE public.model_wear_components 
ADD COLUMN IF NOT EXISTS lifecycle_jobs INTEGER;

COMMENT ON COLUMN public.model_wear_components.lifecycle_jobs IS 
  'Durata in numero di lavori di stampa (jobs), alternativo a lifecycle_pages';
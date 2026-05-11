
ALTER TABLE public.machine_manuals 
  ADD COLUMN IF NOT EXISTS extracted_base_path text,
  ADD COLUMN IF NOT EXISTS is_extracted boolean DEFAULT false;

ALTER TABLE public.model_manuals 
  ADD COLUMN IF NOT EXISTS extracted_base_path text,
  ADD COLUMN IF NOT EXISTS is_extracted boolean DEFAULT false;

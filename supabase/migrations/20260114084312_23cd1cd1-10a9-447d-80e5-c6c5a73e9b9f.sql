-- Add columns for extracted images from manuals
ALTER TABLE public.machine_manuals 
ADD COLUMN IF NOT EXISTS extracted_images JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS extraction_status TEXT DEFAULT 'pending';

-- Create index for faster queries on extraction status
CREATE INDEX IF NOT EXISTS idx_machine_manuals_extraction_status ON public.machine_manuals(extraction_status);
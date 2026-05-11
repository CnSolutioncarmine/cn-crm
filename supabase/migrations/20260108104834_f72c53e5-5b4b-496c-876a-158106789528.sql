-- Add category field to machines table
ALTER TABLE public.machines 
ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'stampante';

-- Update machine_type to include more options
COMMENT ON COLUMN public.machines.category IS 'Category: stampante, multifunzione, plotter, computer, server, accessorio, altro';

-- Add has_color_counter field to determine if machine has color capability
ALTER TABLE public.machines 
ADD COLUMN IF NOT EXISTS has_color_counter BOOLEAN DEFAULT true;

-- Create index for category filtering
CREATE INDEX IF NOT EXISTS idx_machines_category ON public.machines(category);
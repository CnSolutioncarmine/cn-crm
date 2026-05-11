-- Add warranty fields to machines table
ALTER TABLE public.machines 
ADD COLUMN IF NOT EXISTS warranty_end_date date,
ADD COLUMN IF NOT EXISTS warranty_type text,
ADD COLUMN IF NOT EXISTS warranty_notes text;

-- Add intervention_location to tickets if not exists (on-site vs laboratory)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tickets' AND column_name = 'intervention_location') THEN
    ALTER TABLE public.tickets ADD COLUMN intervention_location text DEFAULT 'on-site';
  END IF;
END $$;

COMMENT ON COLUMN public.machines.warranty_end_date IS 'Data scadenza garanzia';
COMMENT ON COLUMN public.machines.warranty_type IS 'Tipo garanzia (produttore, estesa, etc)';
COMMENT ON COLUMN public.machines.warranty_notes IS 'Note garanzia - cosa è incluso';
COMMENT ON COLUMN public.tickets.intervention_location IS 'Luogo intervento: on-site o laboratorio';
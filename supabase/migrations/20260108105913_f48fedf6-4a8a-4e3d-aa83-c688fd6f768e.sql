-- Add 'software' category to machines
-- First update the helper comment for category values
COMMENT ON COLUMN public.machines.category IS 'Allowed values: stampante, multifunzione, plotter, computer, server, accessorio, software, altro';
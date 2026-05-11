-- Add toner part numbers to mps_device_cache
ALTER TABLE public.mps_device_cache 
ADD COLUMN IF NOT EXISTS toner_black_pn text,
ADD COLUMN IF NOT EXISTS toner_cyan_pn text,
ADD COLUMN IF NOT EXISTS toner_magenta_pn text,
ADD COLUMN IF NOT EXISTS toner_yellow_pn text,
ADD COLUMN IF NOT EXISTS maintenance_kit_name text,
ADD COLUMN IF NOT EXISTS maintenance_kit_level integer;

-- Create a table for machine consumable part numbers (persistent across syncs)
CREATE TABLE IF NOT EXISTS public.machine_consumable_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id),
  machine_id uuid REFERENCES public.machines(id) ON DELETE CASCADE,
  consumable_type text NOT NULL, -- 'toner_black', 'toner_cyan', etc.
  part_number text,
  supplier_sku text,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(machine_id, consumable_type)
);

-- Enable RLS
ALTER TABLE public.machine_consumable_parts ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view parts in their companies"
ON public.machine_consumable_parts FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert parts in their companies"
ON public.machine_consumable_parts FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update parts in their companies"
ON public.machine_consumable_parts FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete parts in their companies"
ON public.machine_consumable_parts FOR DELETE
USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Trigger for updated_at
CREATE TRIGGER update_machine_consumable_parts_updated_at
BEFORE UPDATE ON public.machine_consumable_parts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
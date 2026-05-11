-- Add brand column to toshiba_pm_kits
ALTER TABLE public.toshiba_pm_kits 
ADD COLUMN IF NOT EXISTS brand varchar(50) NOT NULL DEFAULT 'Toshiba';

-- Add brand column to toshiba_model_kits
ALTER TABLE public.toshiba_model_kits 
ADD COLUMN IF NOT EXISTS brand varchar(50) NOT NULL DEFAULT 'Toshiba';

-- Create index for filtering by brand
CREATE INDEX IF NOT EXISTS idx_toshiba_pm_kits_brand ON public.toshiba_pm_kits(brand);
CREATE INDEX IF NOT EXISTS idx_toshiba_model_kits_brand ON public.toshiba_model_kits(brand);

-- Create table to store material consumption predictions for tickets
CREATE TABLE IF NOT EXISTS public.ticket_material_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  kit_id UUID REFERENCES public.toshiba_pm_kits(id) ON DELETE SET NULL,
  material_name VARCHAR(255) NOT NULL,
  material_code VARCHAR(100),
  brand VARCHAR(50) NOT NULL,
  current_counter_bw INTEGER,
  current_counter_color INTEGER,
  yield_mono INTEGER,
  yield_color INTEGER,
  estimated_replacement_date DATE,
  estimated_remaining_copies INTEGER,
  status VARCHAR(50) DEFAULT 'active', -- active, replaced, expired
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ticket_material_predictions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view material predictions for their company" 
ON public.ticket_material_predictions FOR SELECT
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can create material predictions for their company"
ON public.ticket_material_predictions FOR INSERT
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update material predictions for their company"
ON public.ticket_material_predictions FOR UPDATE
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete material predictions for their company"
ON public.ticket_material_predictions FOR DELETE
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));
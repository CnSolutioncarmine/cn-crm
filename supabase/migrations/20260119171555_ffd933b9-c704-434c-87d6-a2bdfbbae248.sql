-- Create financing_banks table if not exists
CREATE TABLE IF NOT EXISTS public.financing_banks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.financing_banks ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view financing banks for their company" 
  ON public.financing_banks 
  FOR SELECT 
  USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can create financing banks for their company" 
  ON public.financing_banks 
  FOR INSERT 
  WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update financing banks for their company" 
  ON public.financing_banks 
  FOR UPDATE 
  USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Add ownership_bank_id and bank_practice_number columns to machines table
ALTER TABLE public.machines 
  ADD COLUMN IF NOT EXISTS ownership_bank_id UUID REFERENCES public.financing_banks(id),
  ADD COLUMN IF NOT EXISTS bank_practice_number TEXT;

-- Create index for quick lookups
CREATE INDEX IF NOT EXISTS idx_machines_ownership_bank ON public.machines(ownership_bank_id);
CREATE INDEX IF NOT EXISTS idx_financing_banks_company ON public.financing_banks(company_id);
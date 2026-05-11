-- Create table for storing calculator simulations
CREATE TABLE public.calculator_simulations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  client_name TEXT NOT NULL,
  printer_model TEXT NOT NULL,
  printer_brand TEXT,
  contract_type TEXT NOT NULL,
  duration_months INTEGER NOT NULL,
  billing_type TEXT NOT NULL,
  payment_terms TEXT NOT NULL,
  monthly_mono INTEGER NOT NULL DEFAULT 0,
  monthly_color INTEGER NOT NULL DEFAULT 0,
  fee NUMERIC NOT NULL DEFAULT 0,
  printer_cost NUMERIC NOT NULL DEFAULT 0,
  accessory_cost NUMERIC NOT NULL DEFAULT 0,
  total_service_cost NUMERIC NOT NULL DEFAULT 0,
  capitale_netto NUMERIC NOT NULL DEFAULT 0,
  margin NUMERIC NOT NULL DEFAULT 0,
  margin_percent NUMERIC NOT NULL DEFAULT 0,
  accessories JSONB DEFAULT '[]'::jsonb,
  cost_settings JSONB DEFAULT '{}'::jsonb,
  scenarios JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.calculator_simulations ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view simulations from their company"
ON public.calculator_simulations
FOR SELECT
USING (
  public.is_admin(auth.uid()) OR
  EXISTS (
    SELECT 1 FROM public.company_memberships cm
    WHERE cm.user_id = auth.uid() AND cm.company_id = calculator_simulations.company_id
  )
);

CREATE POLICY "Users can create simulations"
ON public.calculator_simulations
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own simulations"
ON public.calculator_simulations
FOR DELETE
USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Create index for faster queries
CREATE INDEX idx_calculator_simulations_company_id ON public.calculator_simulations(company_id);
CREATE INDEX idx_calculator_simulations_user_id ON public.calculator_simulations(user_id);
CREATE INDEX idx_calculator_simulations_created_at ON public.calculator_simulations(created_at DESC);
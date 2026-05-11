-- Create website_contracts table
CREATE TABLE public.website_contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  quote_id UUID REFERENCES public.website_quotes(id) ON DELETE SET NULL,
  
  -- Contract data
  contract_number TEXT NOT NULL,
  contract_type TEXT NOT NULL DEFAULT 'sviluppo_assistenza',
  status TEXT NOT NULL DEFAULT 'bozza',
  
  -- Economic details
  website_price NUMERIC(10,2) DEFAULT 0,
  first_year_assistance_price NUMERIC(10,2) DEFAULT 0,
  annual_assistance_price NUMERIC(10,2) DEFAULT 0,
  hosting_annual_price NUMERIC(10,2) DEFAULT 0,
  
  -- Payment plan
  payment_deposit_percent INTEGER DEFAULT 30,
  payment_mockup_percent INTEGER DEFAULT 40,
  payment_final_percent INTEGER DEFAULT 30,
  
  -- Assistance type
  assistance_type TEXT,
  assistance_period TEXT DEFAULT 'annuale',
  
  -- Dates
  start_date DATE,
  end_date DATE,
  signed_at TIMESTAMP WITH TIME ZONE,
  
  -- Timeline
  estimated_days INTEGER DEFAULT 60,
  max_days INTEGER DEFAULT 75,
  
  -- Notes
  notes TEXT,
  special_terms TEXT,
  
  -- Metadata
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create trigger for updated_at
CREATE TRIGGER update_website_contracts_updated_at
  BEFORE UPDATE ON public.website_contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to generate contract number
CREATE OR REPLACE FUNCTION public.generate_website_contract_number()
RETURNS TRIGGER AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(contract_number FROM 'CW-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.website_contracts
  WHERE contract_number LIKE 'CW-' || year_part || '-%';
  
  NEW.contract_number := 'CW-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for contract number generation
CREATE TRIGGER generate_website_contract_number_trigger
  BEFORE INSERT ON public.website_contracts
  FOR EACH ROW
  WHEN (NEW.contract_number IS NULL OR NEW.contract_number = '')
  EXECUTE FUNCTION public.generate_website_contract_number();

-- Enable RLS
ALTER TABLE public.website_contracts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view contracts of their companies"
  ON public.website_contracts FOR SELECT
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can insert contracts for their companies"
  ON public.website_contracts FOR INSERT
  WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can update contracts of their companies"
  ON public.website_contracts FOR UPDATE
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can delete contracts of their companies"
  ON public.website_contracts FOR DELETE
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())));
-- Create enum for client status
CREATE TYPE public.client_status AS ENUM ('lead', 'prospect', 'attivo', 'sospeso', 'cessato');

-- Create enum for quote status
CREATE TYPE public.quote_status AS ENUM ('bozza', 'inviato', 'accettato', 'rifiutato');

-- Create enum for machine type
CREATE TYPE public.machine_type AS ENUM ('mono', 'colore', 'mfp');

-- Create enum for machine condition
CREATE TYPE public.machine_condition AS ENUM ('nuovo', 'ricondizionato');

-- Create enum for assistance type
CREATE TYPE public.assistance_type AS ENUM ('full', 'partial');

-- Create enum for SLA
CREATE TYPE public.sla_type AS ENUM ('8h', '24h', '48h');

-- Create clients table
CREATE TABLE public.clients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_name TEXT NOT NULL,
  vat_number TEXT,
  fiscal_code TEXT,
  pec TEXT,
  sdi TEXT,
  legal_address TEXT,
  installation_address TEXT,
  sector TEXT,
  company_size TEXT,
  decision_maker_name TEXT,
  decision_maker_email TEXT,
  decision_maker_phone TEXT,
  tech_contact_name TEXT,
  tech_contact_email TEXT,
  tech_contact_phone TEXT,
  admin_contact_name TEXT,
  admin_contact_email TEXT,
  admin_contact_phone TEXT,
  status client_status NOT NULL DEFAULT 'lead',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create rental quotes table
CREATE TABLE public.rental_quotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_number TEXT NOT NULL UNIQUE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_phone TEXT,
  client_address TEXT,
  
  -- Machine details
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  machine_type machine_type NOT NULL DEFAULT 'colore',
  machine_condition machine_condition NOT NULL DEFAULT 'nuovo',
  machine_value DECIMAL(10,2) DEFAULT 0,
  
  -- Rental terms
  duration_months INTEGER NOT NULL DEFAULT 36,
  monthly_fee DECIMAL(10,2) NOT NULL,
  copy_cost_bw DECIMAL(10,4) NOT NULL,
  copy_cost_color DECIMAL(10,4) DEFAULT 0,
  included_copies_bw INTEGER DEFAULT 0,
  included_copies_color INTEGER DEFAULT 0,
  
  -- Options
  assistance_included BOOLEAN DEFAULT true,
  assistance_type assistance_type DEFAULT 'full',
  toner_included BOOLEAN DEFAULT true,
  sla sla_type DEFAULT '48h',
  installation_included BOOLEAN DEFAULT true,
  old_machine_pickup BOOLEAN DEFAULT false,
  early_termination_penalty DECIMAL(10,2) DEFAULT 0,
  
  -- Metadata
  notes TEXT,
  status quote_status NOT NULL DEFAULT 'bozza',
  valid_days INTEGER DEFAULT 30,
  valid_until DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_quotes ENABLE ROW LEVEL SECURITY;

-- Create policies for clients (public access for now, will restrict with auth later)
CREATE POLICY "Allow all access to clients" ON public.clients
  FOR ALL USING (true) WITH CHECK (true);

-- Create policies for rental_quotes (public access for now, will restrict with auth later)
CREATE POLICY "Allow all access to rental_quotes" ON public.rental_quotes
  FOR ALL USING (true) WITH CHECK (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_rental_quotes_updated_at
  BEFORE UPDATE ON public.rental_quotes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to generate quote number
CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS TRIGGER AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(quote_number FROM 'PRV-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.rental_quotes
  WHERE quote_number LIKE 'PRV-' || year_part || '-%';
  
  NEW.quote_number := 'PRV-' || year_part || '-' || LPAD(sequence_num::TEXT, 3, '0');
  NEW.valid_until := (now() + (NEW.valid_days || ' days')::INTERVAL)::DATE;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger to auto-generate quote number
CREATE TRIGGER generate_rental_quote_number
  BEFORE INSERT ON public.rental_quotes
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_quote_number();
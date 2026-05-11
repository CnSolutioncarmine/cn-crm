-- Tabella preventivi vendita
CREATE TABLE public.sales_quotes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_number TEXT NOT NULL UNIQUE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  client_email TEXT,
  client_phone TEXT,
  client_address TEXT,
  
  -- Macchina
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  machine_type public.machine_type NOT NULL DEFAULT 'colore',
  machine_condition public.machine_condition NOT NULL DEFAULT 'nuovo',
  
  -- Prezzi
  list_price NUMERIC NOT NULL DEFAULT 0,
  discount_percentage NUMERIC DEFAULT 0,
  discount_amount NUMERIC DEFAULT 0,
  final_price NUMERIC NOT NULL DEFAULT 0,
  
  -- Opzioni
  installation_included BOOLEAN DEFAULT true,
  training_included BOOLEAN DEFAULT false,
  warranty_months INTEGER DEFAULT 12,
  extended_warranty_months INTEGER DEFAULT 0,
  extended_warranty_cost NUMERIC DEFAULT 0,
  
  -- Ritiro usato
  old_machine_pickup BOOLEAN DEFAULT false,
  old_machine_brand TEXT,
  old_machine_model TEXT,
  old_machine_value NUMERIC DEFAULT 0,
  
  -- Stato
  status public.quote_status NOT NULL DEFAULT 'bozza',
  valid_days INTEGER DEFAULT 30,
  valid_until DATE,
  notes TEXT,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.sales_quotes ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Authenticated users can view sales quotes" 
ON public.sales_quotes FOR SELECT 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert sales quotes" 
ON public.sales_quotes FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update sales quotes" 
ON public.sales_quotes FOR UPDATE 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "HR/Admin can delete sales quotes" 
ON public.sales_quotes FOR DELETE 
USING (is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_sales_quotes_updated_at
  BEFORE UPDATE ON public.sales_quotes
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Funzione per generare numero preventivo vendita
CREATE OR REPLACE FUNCTION public.generate_sales_quote_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(quote_number FROM 'PV-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.sales_quotes
  WHERE quote_number LIKE 'PV-' || year_part || '-%';
  
  NEW.quote_number := 'PV-' || year_part || '-' || LPAD(sequence_num::TEXT, 3, '0');
  NEW.valid_until := (now() + (NEW.valid_days || ' days')::INTERVAL)::DATE;
  RETURN NEW;
END;
$function$;

-- Trigger per generare numero automatico
CREATE TRIGGER generate_sales_quote_number_trigger
  BEFORE INSERT ON public.sales_quotes
  FOR EACH ROW
  EXECUTE FUNCTION generate_sales_quote_number();
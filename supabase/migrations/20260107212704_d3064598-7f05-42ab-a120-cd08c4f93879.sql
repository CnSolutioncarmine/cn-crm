-- Crea enum per le categorie prodotto
CREATE TYPE public.product_category AS ENUM (
  'stampante',
  'computer',
  'server_networking',
  'cancelleria',
  'software'
);

-- Tabella per le righe prodotto nei preventivi noleggio
CREATE TABLE public.rental_quote_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.rental_quotes(id) ON DELETE CASCADE,
  product_category product_category NOT NULL DEFAULT 'stampante',
  brand TEXT,
  model TEXT NOT NULL,
  description TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  -- Campi specifici stampante
  machine_type machine_type,
  machine_condition machine_condition,
  machine_value NUMERIC,
  copy_cost_bw NUMERIC,
  copy_cost_color NUMERIC,
  included_copies_bw INTEGER,
  included_copies_color INTEGER,
  -- Campi specifici computer/server
  cpu TEXT,
  ram TEXT,
  storage TEXT,
  os TEXT,
  -- Campi specifici software
  license_type TEXT,
  license_duration_months INTEGER,
  users_included INTEGER,
  -- Costi
  monthly_fee NUMERIC NOT NULL DEFAULT 0,
  unit_price NUMERIC,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella per le righe prodotto nei preventivi vendita
CREATE TABLE public.sales_quote_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quote_id UUID NOT NULL REFERENCES public.sales_quotes(id) ON DELETE CASCADE,
  product_category product_category NOT NULL DEFAULT 'stampante',
  brand TEXT,
  model TEXT NOT NULL,
  description TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  -- Campi specifici stampante
  machine_type machine_type,
  machine_condition machine_condition,
  -- Campi specifici computer/server
  cpu TEXT,
  ram TEXT,
  storage TEXT,
  os TEXT,
  -- Campi specifici software
  license_type TEXT,
  license_duration_months INTEGER,
  users_included INTEGER,
  -- Prezzi
  list_price NUMERIC NOT NULL DEFAULT 0,
  discount_percentage NUMERIC DEFAULT 0,
  discount_amount NUMERIC DEFAULT 0,
  final_price NUMERIC NOT NULL DEFAULT 0,
  warranty_months INTEGER DEFAULT 12,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.rental_quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_quote_items ENABLE ROW LEVEL SECURITY;

-- Policies per rental_quote_items
CREATE POLICY "Authenticated users can view rental quote items" 
ON public.rental_quote_items FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert rental quote items" 
ON public.rental_quote_items FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update rental quote items" 
ON public.rental_quote_items FOR UPDATE USING (true);

CREATE POLICY "Authenticated users can delete rental quote items" 
ON public.rental_quote_items FOR DELETE USING (true);

-- Policies per sales_quote_items
CREATE POLICY "Authenticated users can view sales quote items" 
ON public.sales_quote_items FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert sales quote items" 
ON public.sales_quote_items FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update sales quote items" 
ON public.sales_quote_items FOR UPDATE USING (true);

CREATE POLICY "Authenticated users can delete sales quote items" 
ON public.sales_quote_items FOR DELETE USING (true);
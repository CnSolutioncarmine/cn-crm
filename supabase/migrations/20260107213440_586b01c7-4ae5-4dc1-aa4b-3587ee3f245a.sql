-- Create products table with all pricing and category info
CREATE TABLE public.products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  sku TEXT UNIQUE,
  product_category product_category NOT NULL DEFAULT 'stampante',
  brand TEXT,
  model TEXT,
  image_url TEXT,
  
  -- Pricing
  purchase_price NUMERIC(10,2) DEFAULT 0,
  last_purchase_price NUMERIC(10,2) DEFAULT 0,
  recommended_sale_price NUMERIC(10,2) DEFAULT 0,
  recommended_rental_fee NUMERIC(10,2) DEFAULT 0,
  
  -- Printer specific
  machine_type machine_type DEFAULT 'colore',
  recommended_copy_cost_bw NUMERIC(10,4) DEFAULT 0,
  recommended_copy_cost_color NUMERIC(10,4) DEFAULT 0,
  included_copies_bw INTEGER DEFAULT 0,
  included_copies_color INTEGER DEFAULT 0,
  
  -- Computer/Server specific
  cpu TEXT,
  ram TEXT,
  storage TEXT,
  os TEXT,
  
  -- Software specific
  license_type TEXT,
  license_duration_months INTEGER,
  users_included INTEGER,
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Products are viewable by authenticated users" 
ON public.products 
FOR SELECT 
TO authenticated
USING (true);

CREATE POLICY "Products can be managed by admins" 
ON public.products 
FOR ALL 
TO authenticated
USING (public.is_admin(auth.uid()));

-- Allow all authenticated users to insert/update for now (simpler for demo)
CREATE POLICY "Products can be created by authenticated users" 
ON public.products 
FOR INSERT 
TO authenticated
WITH CHECK (true);

CREATE POLICY "Products can be updated by authenticated users" 
ON public.products 
FOR UPDATE 
TO authenticated
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
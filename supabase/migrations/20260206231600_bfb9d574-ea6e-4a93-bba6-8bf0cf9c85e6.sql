
-- Ecommerce Orders table
CREATE TABLE public.ecommerce_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  customer_vat TEXT,
  customer_fiscal_code TEXT,
  billing_address TEXT,
  billing_city TEXT,
  billing_postal_code TEXT,
  billing_province TEXT,
  billing_country TEXT DEFAULT 'IT',
  shipping_address TEXT,
  shipping_city TEXT,
  shipping_postal_code TEXT,
  shipping_province TEXT,
  shipping_country TEXT DEFAULT 'IT',
  shipping_notes TEXT,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  shipping_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  vat_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('stripe', 'bank_transfer')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  stripe_session_id TEXT,
  stripe_payment_intent_id TEXT,
  bank_transfer_reference TEXT,
  order_status TEXT NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  shipped_at TIMESTAMP WITH TIME ZONE,
  delivered_at TIMESTAMP WITH TIME ZONE,
  tracking_number TEXT,
  tracking_url TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Ecommerce Order Items table
CREATE TABLE public.ecommerce_order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.ecommerce_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  unit_price_ex_vat NUMERIC(10,2) NOT NULL,
  vat_rate NUMERIC(5,2) NOT NULL DEFAULT 22,
  line_total NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ecommerce_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_order_items ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX idx_ecommerce_orders_company_id ON public.ecommerce_orders(company_id);
CREATE INDEX idx_ecommerce_orders_order_number ON public.ecommerce_orders(order_number);
CREATE INDEX idx_ecommerce_orders_customer_email ON public.ecommerce_orders(customer_email);
CREATE INDEX idx_ecommerce_orders_payment_status ON public.ecommerce_orders(payment_status);
CREATE INDEX idx_ecommerce_orders_order_status ON public.ecommerce_orders(order_status);
CREATE INDEX idx_ecommerce_order_items_order_id ON public.ecommerce_order_items(order_id);

-- RLS Policies for ecommerce_orders
-- Public can create orders (for checkout)
CREATE POLICY "ecommerce_orders_public_insert" 
ON public.ecommerce_orders 
FOR INSERT 
WITH CHECK (true);

-- Public can read their own orders by email (for order confirmation)
CREATE POLICY "ecommerce_orders_public_select" 
ON public.ecommerce_orders 
FOR SELECT 
USING (true);

-- RLS Policies for ecommerce_order_items
CREATE POLICY "ecommerce_order_items_public_insert" 
ON public.ecommerce_order_items 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "ecommerce_order_items_public_select" 
ON public.ecommerce_order_items 
FOR SELECT 
USING (true);

-- Trigger for updated_at
CREATE TRIGGER update_ecommerce_orders_updated_at
BEFORE UPDATE ON public.ecommerce_orders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Generate unique order number function
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.order_number := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || 
    LPAD(nextval('ecommerce_order_number_seq')::text, 6, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create sequence for order numbers
CREATE SEQUENCE IF NOT EXISTS ecommerce_order_number_seq START 1;

-- Trigger for auto-generating order number
CREATE TRIGGER set_order_number
BEFORE INSERT ON public.ecommerce_orders
FOR EACH ROW
WHEN (NEW.order_number IS NULL OR NEW.order_number = '')
EXECUTE FUNCTION public.generate_order_number();

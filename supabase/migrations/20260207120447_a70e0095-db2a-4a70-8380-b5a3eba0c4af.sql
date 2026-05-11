-- Script 2: Tabelle Principali per E-commerce

-- PROFILES (for e-commerce customers - different from employees table)
CREATE TABLE IF NOT EXISTS public.ecommerce_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  company_name text NOT NULL,
  email text NOT NULL,
  phone text,
  vat_number text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ADDRESSES (for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Casa',
  company_name text,
  address text NOT NULL,
  city text NOT NULL,
  postal_code text NOT NULL,
  province text,
  country text NOT NULL DEFAULT 'Italia',
  phone text,
  notes text,
  is_default_shipping boolean NOT NULL DEFAULT false,
  is_default_billing boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- PAYMENT_METHODS (for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL,
  label text NOT NULL DEFAULT 'Metodo di pagamento',
  is_default boolean NOT NULL DEFAULT false,
  bank_name text,
  iban text,
  bic_swift text,
  card_last_four text,
  card_brand text,
  card_expiry_month integer,
  card_expiry_year integer,
  credit_limit numeric,
  payment_terms_days integer DEFAULT 30,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- USER_PAYMENT_METHODS (admin-assigned payment options for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_user_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  payment_type text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  credit_limit numeric,
  payment_terms_days integer DEFAULT 30,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ORDERS (for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  order_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  subtotal numeric NOT NULL,
  shipping_cost numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL,
  billing_company_name text NOT NULL,
  billing_vat_number text,
  billing_address text NOT NULL,
  billing_city text NOT NULL,
  billing_postal_code text NOT NULL,
  billing_province text,
  shipping_address text NOT NULL,
  shipping_city text NOT NULL,
  shipping_postal_code text NOT NULL,
  shipping_province text,
  shipping_notes text,
  payment_method_id uuid,
  payment_method_type text,
  payment_method_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ORDER_ITEMS (for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.ecommerce_orders(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  product_sku text NOT NULL,
  product_name text NOT NULL,
  product_image_url text,
  quantity integer NOT NULL,
  unit_price numeric NOT NULL,
  total_price numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- WISHLISTS (for e-commerce)
CREATE TABLE IF NOT EXISTS public.ecommerce_wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

-- ECOMMERCE_NOTIFICATIONS (separate from existing notifications)
CREATE TABLE IF NOT EXISTS public.ecommerce_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
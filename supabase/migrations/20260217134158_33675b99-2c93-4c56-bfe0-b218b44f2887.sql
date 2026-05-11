-- Add discount and gift support to order items
ALTER TABLE public.ecommerce_order_items
  ADD COLUMN IF NOT EXISTS discount_percent numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_gift boolean DEFAULT false;

-- Add coupon and discount support to orders
ALTER TABLE public.ecommerce_orders
  ADD COLUMN IF NOT EXISTS coupon_code text,
  ADD COLUMN IF NOT EXISTS coupon_discount numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;
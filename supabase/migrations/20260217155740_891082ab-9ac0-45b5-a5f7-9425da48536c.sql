-- Add weight_kg column to ecommerce_order_items
ALTER TABLE public.ecommerce_order_items
ADD COLUMN weight_kg NUMERIC DEFAULT 0;

-- Backfill weight from products table
UPDATE public.ecommerce_order_items oi
SET weight_kg = COALESCE(p.weight_kg, 0)
FROM public.products p
WHERE oi.product_id = p.id;
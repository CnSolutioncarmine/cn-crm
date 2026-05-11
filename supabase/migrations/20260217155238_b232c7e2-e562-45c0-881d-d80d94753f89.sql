-- Add floor delivery fields to ecommerce_orders
ALTER TABLE public.ecommerce_orders ADD COLUMN floor_delivery_enabled boolean DEFAULT false;
ALTER TABLE public.ecommerce_orders ADD COLUMN floor_delivery_cost numeric DEFAULT 0;
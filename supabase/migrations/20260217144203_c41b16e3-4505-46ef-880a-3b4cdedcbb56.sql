
ALTER TABLE public.ecommerce_shipping_cost_tiers
ADD COLUMN sell_price NUMERIC(10,2) DEFAULT NULL;

-- Populate sell_price for customer_delivery tiers (sell_price = cost, since cost IS the selling price there)
UPDATE public.ecommerce_shipping_cost_tiers
SET sell_price = cost
WHERE tier_type IN ('customer_delivery', 'floor_delivery');

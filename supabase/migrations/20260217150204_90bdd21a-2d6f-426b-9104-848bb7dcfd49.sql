-- Allow public read access for storefront shipping calculation
CREATE POLICY "Public can view shipping cost tiers"
ON public.ecommerce_shipping_cost_tiers
FOR SELECT
USING (true);
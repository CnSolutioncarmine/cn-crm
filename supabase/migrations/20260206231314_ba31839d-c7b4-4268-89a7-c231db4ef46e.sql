-- Allow public read access to ecommerce_settings for the catalog API
CREATE POLICY "ecommerce_settings_public_read" 
ON public.ecommerce_settings 
FOR SELECT 
USING (is_active = true);

-- Allow public read access to ecommerce_markup_rules for price calculation
CREATE POLICY "ecommerce_markup_rules_public_read" 
ON public.ecommerce_markup_rules 
FOR SELECT 
USING (is_active = true);

-- Allow public read access to ecommerce_shipping_methods for shipping calculation
CREATE POLICY "ecommerce_shipping_methods_public_read" 
ON public.ecommerce_shipping_methods 
FOR SELECT 
USING (is_active = true);

-- Allow public read access to ecommerce_shipping_zones for shipping calculation
CREATE POLICY "ecommerce_shipping_zones_public_read" 
ON public.ecommerce_shipping_zones 
FOR SELECT 
USING (is_active = true);
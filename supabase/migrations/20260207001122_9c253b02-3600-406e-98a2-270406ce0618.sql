-- Add public read access policy for products (e-commerce catalog)
CREATE POLICY "Allow public read access for products"
ON public.products
FOR SELECT
TO anon, authenticated
USING (true);
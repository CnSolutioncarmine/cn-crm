
-- Allow public read access to price_list_markup_rules
CREATE POLICY "Public read access for price_list_markup_rules"
ON public.price_list_markup_rules
FOR SELECT
USING (true);

-- Allow public read access to price_list_items
CREATE POLICY "Public read access for price_list_items"
ON public.price_list_items
FOR SELECT
USING (true);

-- Allow public read access to clients (needed for e-commerce catalog)
CREATE POLICY "Public read access for clients"
ON public.clients
FOR SELECT
USING (true);

-- Allow company members to UPDATE ecommerce_orders
CREATE POLICY "Company members can update ecommerce orders"
ON public.ecommerce_orders FOR UPDATE
USING (user_belongs_to_company(auth.uid(), company_id))
WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- Allow company members to UPDATE ecommerce_order_items (via order's company)
CREATE POLICY "Company members can update ecommerce order items"
ON public.ecommerce_order_items FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM ecommerce_orders
  WHERE ecommerce_orders.id = ecommerce_order_items.order_id
  AND user_belongs_to_company(auth.uid(), ecommerce_orders.company_id)
))
WITH CHECK (EXISTS (
  SELECT 1 FROM ecommerce_orders
  WHERE ecommerce_orders.id = ecommerce_order_items.order_id
  AND user_belongs_to_company(auth.uid(), ecommerce_orders.company_id)
));

-- Allow company members to DELETE ecommerce_order_items
CREATE POLICY "Company members can delete ecommerce order items"
ON public.ecommerce_order_items FOR DELETE
USING (EXISTS (
  SELECT 1 FROM ecommerce_orders
  WHERE ecommerce_orders.id = ecommerce_order_items.order_id
  AND user_belongs_to_company(auth.uid(), ecommerce_orders.company_id)
));

-- Allow company members to INSERT ecommerce_order_items (via company)
CREATE POLICY "Company members can insert ecommerce order items"
ON public.ecommerce_order_items FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM ecommerce_orders
  WHERE ecommerce_orders.id = ecommerce_order_items.order_id
  AND user_belongs_to_company(auth.uid(), ecommerce_orders.company_id)
));
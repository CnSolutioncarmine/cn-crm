-- Aggiungo la colonna user_id alle tabelle ecommerce esistenti che non ce l'hanno

-- Aggiungo user_id a ecommerce_orders
ALTER TABLE public.ecommerce_orders ADD COLUMN IF NOT EXISTS user_id uuid;

-- Ora creo le policies per le tabelle rimanenti (usando user_id dove disponibile)

-- ECOMMERCE_ORDER_ITEMS policies - usa order_id per verificare ownership
CREATE POLICY "Users can view their ecommerce order items" ON public.ecommerce_order_items 
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.ecommerce_orders 
      WHERE public.ecommerce_orders.id = public.ecommerce_order_items.order_id 
      AND public.ecommerce_orders.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create ecommerce order items for their orders" ON public.ecommerce_order_items 
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ecommerce_orders 
      WHERE public.ecommerce_orders.id = public.ecommerce_order_items.order_id 
      AND public.ecommerce_orders.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all ecommerce order items" ON public.ecommerce_order_items 
  FOR SELECT USING (has_role(auth.uid(), 'admin'));

-- ECOMMERCE_WISHLISTS policies
CREATE POLICY "Users can view their own ecommerce wishlist" ON public.ecommerce_wishlists FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can add to their own ecommerce wishlist" ON public.ecommerce_wishlists FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can remove from their own ecommerce wishlist" ON public.ecommerce_wishlists FOR DELETE USING (auth.uid() = user_id);

-- ECOMMERCE_NOTIFICATIONS policies
CREATE POLICY "Users can view their own ecommerce notifications" ON public.ecommerce_notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own ecommerce notifications" ON public.ecommerce_notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own ecommerce notifications" ON public.ecommerce_notifications FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own ecommerce notifications" ON public.ecommerce_notifications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can insert ecommerce notifications for any user" ON public.ecommerce_notifications FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'));
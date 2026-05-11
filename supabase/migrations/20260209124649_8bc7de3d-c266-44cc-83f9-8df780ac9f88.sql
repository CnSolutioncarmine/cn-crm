
-- 1. Make user_id nullable for guest orders
ALTER TABLE public.orders ALTER COLUMN user_id DROP NOT NULL;

-- 2. Allow guest order creation (anonymous insert with guest_email)
CREATE POLICY "Allow guest order creation"
ON public.orders FOR INSERT
WITH CHECK (user_id IS NULL AND guest_email IS NOT NULL);

-- 3. Allow user_id sync on guest orders (associate guest orders to authenticated user)
CREATE POLICY "Allow user_id sync on guest orders"
ON public.orders FOR UPDATE
USING (user_id IS NULL AND guest_email IS NOT NULL)
WITH CHECK (user_id IS NOT NULL);

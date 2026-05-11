
-- 1. Enable RLS on all 6 ecommerce tables
ALTER TABLE public.ecommerce_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_user_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_wishlists ENABLE ROW LEVEL SECURITY;

-- 2. Policies for ecommerce_addresses
CREATE POLICY "Users manage own addresses" ON public.ecommerce_addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. Policies for ecommerce_profiles
CREATE POLICY "Users manage own profile" ON public.ecommerce_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. Policies for ecommerce_payment_methods (reference table, read-only for authenticated)
CREATE POLICY "Authenticated read payment methods" ON public.ecommerce_payment_methods
  FOR SELECT TO authenticated USING (true);

-- 5. Policies for ecommerce_user_payment_methods
CREATE POLICY "Users manage own payment methods" ON public.ecommerce_user_payment_methods
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. Policies for ecommerce_notifications
CREATE POLICY "Users manage own notifications" ON public.ecommerce_notifications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 7. Policies for ecommerce_wishlists
CREATE POLICY "Users manage own wishlists" ON public.ecommerce_wishlists
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 8. Make contract-attachments bucket private
UPDATE storage.buckets SET public = false WHERE name = 'contract-attachments';

-- 9. Drop overly permissive storage policy for contract-attachments
DROP POLICY IF EXISTS "Public read access for contract attachments" ON storage.objects;

-- 10. Create proper storage policies for contract-attachments
CREATE POLICY "Authenticated read contract attachments" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'contract-attachments');

CREATE POLICY "Authenticated upload contract attachments" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'contract-attachments');

CREATE POLICY "Authenticated update contract attachments" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'contract-attachments');

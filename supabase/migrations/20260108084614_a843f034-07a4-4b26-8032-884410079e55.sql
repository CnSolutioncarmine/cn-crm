-- Add DELETE policy for customer_users table for admins
CREATE POLICY "Admins can delete customer users"
ON public.customer_users
FOR DELETE
USING (is_admin(auth.uid()));

-- Add INSERT policy for customer_users for admins
CREATE POLICY "Admins can insert customer users"
ON public.customer_users
FOR INSERT
WITH CHECK (is_admin(auth.uid()));
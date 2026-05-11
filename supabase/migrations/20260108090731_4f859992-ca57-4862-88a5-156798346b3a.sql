-- Fix customer_users INSERT policy to work correctly
-- The issue is that signUp changes auth.uid() to the new user, breaking the admin check

-- Drop old policies
DROP POLICY IF EXISTS "Admins can insert customer users" ON public.customer_users;
DROP POLICY IF EXISTS "Admins can manage customer users" ON public.customer_users;
DROP POLICY IF EXISTS "Admins can delete customer users" ON public.customer_users;

-- Create proper policies using is_super_admin which uses security definer
CREATE POLICY "Admins can manage all customer users"
ON public.customer_users
FOR ALL
USING (is_super_admin(auth.uid()))
WITH CHECK (is_super_admin(auth.uid()));

-- Also allow company admins to manage customer users for their clients
CREATE POLICY "Company admins can manage customer users for their clients"
ON public.customer_users
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    JOIN public.company_memberships cm ON cm.company_id = c.company_id
    WHERE c.id = customer_users.client_id
    AND cm.user_id = auth.uid()
    AND cm.role IN ('owner', 'admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.clients c
    JOIN public.company_memberships cm ON cm.company_id = c.company_id
    WHERE c.id = customer_users.client_id
    AND cm.user_id = auth.uid()
    AND cm.role IN ('owner', 'admin')
  )
);
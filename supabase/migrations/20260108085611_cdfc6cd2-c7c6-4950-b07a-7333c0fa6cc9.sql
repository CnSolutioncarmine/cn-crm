-- Fix RLS policy for company_memberships to avoid recursion
DROP POLICY IF EXISTS "Users can view memberships for their companies" ON public.company_memberships;

CREATE POLICY "Users can view their own memberships"
ON public.company_memberships
FOR SELECT
USING (user_id = auth.uid() OR is_super_admin(auth.uid()));
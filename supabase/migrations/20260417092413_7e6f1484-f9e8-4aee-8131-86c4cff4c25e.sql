-- Allow authenticated users to read global consumable templates (company_id IS NULL)
-- in addition to their own company's consumables.
DROP POLICY IF EXISTS "Users can view consumables of their company" ON public.consumable_specifications;

CREATE POLICY "Users can view company and global consumables"
ON public.consumable_specifications
FOR SELECT
TO authenticated
USING (
  company_id IS NULL
  OR public.user_belongs_to_company(company_id)
);
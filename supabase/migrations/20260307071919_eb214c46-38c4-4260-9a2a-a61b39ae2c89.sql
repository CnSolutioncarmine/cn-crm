
-- Security definer function to get employee's company_id without triggering RLS
CREATE OR REPLACE FUNCTION public.get_employee_company_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id FROM public.employees WHERE user_id = _user_id LIMIT 1
$$;

-- Allow employees to see colleagues in the same company
CREATE POLICY "Employees can view colleagues in same company"
ON public.employees
FOR SELECT
TO authenticated
USING (
  company_id = public.get_employee_company_id(auth.uid())
);


-- Drop existing policies
DROP POLICY IF EXISTS supplier_ftp_config_insert ON public.supplier_ftp_config;
DROP POLICY IF EXISTS supplier_ftp_config_update ON public.supplier_ftp_config;
DROP POLICY IF EXISTS supplier_ftp_config_select ON public.supplier_ftp_config;
DROP POLICY IF EXISTS supplier_ftp_config_delete ON public.supplier_ftp_config;

-- Create a security definer function to check company membership
CREATE OR REPLACE FUNCTION public.user_belongs_to_company(check_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM employees
    WHERE user_id = auth.uid()
      AND company_id = check_company_id
  )
$$;

-- Recreate policies using the security definer function
CREATE POLICY "supplier_ftp_config_select" 
ON public.supplier_ftp_config 
FOR SELECT 
TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "supplier_ftp_config_insert" 
ON public.supplier_ftp_config 
FOR INSERT 
TO authenticated
WITH CHECK (public.user_belongs_to_company(company_id));

CREATE POLICY "supplier_ftp_config_update" 
ON public.supplier_ftp_config 
FOR UPDATE 
TO authenticated
USING (public.user_belongs_to_company(company_id))
WITH CHECK (public.user_belongs_to_company(company_id));

CREATE POLICY "supplier_ftp_config_delete" 
ON public.supplier_ftp_config 
FOR DELETE 
TO authenticated
USING (public.user_belongs_to_company(company_id));

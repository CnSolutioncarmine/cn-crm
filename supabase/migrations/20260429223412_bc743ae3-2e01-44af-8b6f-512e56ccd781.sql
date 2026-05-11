
CREATE OR REPLACE FUNCTION public.dottore_list_backoffice_users()
RETURNS TABLE(user_id uuid, email text, display_name text, vendor_count bigint)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'responsabile_commerciale'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    u.email::text AS email,
    COALESCE(
      NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''),
      p.company_name,
      u.email::text
    ) AS display_name,
    COALESCE((
      SELECT COUNT(*) FROM public.dottore_vendors v
      WHERE v.manager_user_id = u.id
    ), 0) AS vendor_count
  FROM auth.users u
  JOIN public.user_roles ur ON ur.user_id = u.id AND ur.role = 'backoffice_dottore'
  LEFT JOIN public.profiles p ON p.user_id = u.id
  LEFT JOIN public.employees e ON e.user_id = u.id
  ORDER BY display_name;
END;
$$;

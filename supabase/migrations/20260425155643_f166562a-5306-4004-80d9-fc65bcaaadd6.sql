-- 1) Aggiorna RPC ricerca utenti includendo responsabile_commerciale
CREATE OR REPLACE FUNCTION public.dottore_search_users(_search text)
RETURNS TABLE(user_id uuid, email text, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'responsabile_commerciale'::app_role)
    OR public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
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
    ) AS display_name
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.user_id = u.id
  LEFT JOIN public.employees e ON e.user_id = u.id
  WHERE
    _search IS NULL
    OR _search = ''
    OR u.email ILIKE '%' || _search || '%'
    OR p.company_name ILIKE '%' || _search || '%'
    OR CONCAT_WS(' ', e.first_name, e.last_name) ILIKE '%' || _search || '%'
  ORDER BY u.email
  LIMIT 20;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dottore_search_users(text) TO authenticated;

-- 2) RPC per assegnare ruolo vendor_esterno (idempotente)
CREATE OR REPLACE FUNCTION public.dottore_assign_vendor_role(_target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'responsabile_commerciale'::app_role)
    OR public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_target_user_id, 'vendor_esterno'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.dottore_assign_vendor_role(uuid) TO authenticated;
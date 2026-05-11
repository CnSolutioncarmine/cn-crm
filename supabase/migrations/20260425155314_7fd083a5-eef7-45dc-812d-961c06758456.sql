-- RPC per cercare utenti esistenti da assegnare come vendor del Dottore
CREATE OR REPLACE FUNCTION public.dottore_search_users(_search text)
RETURNS TABLE(user_id uuid, email text, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Solo staff può cercare utenti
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
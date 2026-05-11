
CREATE OR REPLACE FUNCTION public.get_employees_last_sign_in(employee_user_ids uuid[])
RETURNS TABLE(user_id uuid, last_sign_in_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT u.id as user_id, u.last_sign_in_at
  FROM auth.users u
  WHERE u.id = ANY(employee_user_ids)
$$;

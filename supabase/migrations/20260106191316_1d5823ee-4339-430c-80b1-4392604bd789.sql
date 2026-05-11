-- Aggiungi il ruolo 'hr' all'enum app_role
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'hr';

-- Crea funzione per verificare se l'utente è admin
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'admin'
  )
$$;

-- Crea funzione per ottenere il ruolo dell'utente
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Policy per permettere agli admin di gestire i ruoli
CREATE POLICY "Admins can manage user roles" 
ON public.user_roles 
FOR ALL 
USING (public.is_admin(auth.uid()));

-- Policy per HR di vedere i ruoli
CREATE POLICY "HR can view user roles" 
ON public.user_roles 
FOR SELECT 
USING (public.is_hr_or_admin(auth.uid()));
-- Enum per ruoli aziendali
CREATE TYPE public.company_role_type AS ENUM ('owner', 'admin', 'member', 'viewer');

-- Tabella aziende
CREATE TABLE public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  vat_number TEXT,
  fiscal_code TEXT,
  address TEXT,
  city TEXT,
  province TEXT,
  postal_code TEXT,
  phone TEXT,
  email TEXT,
  pec TEXT,
  sdi TEXT,
  logo_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Tabella membership utente-azienda
CREATE TABLE public.company_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  role company_role_type NOT NULL DEFAULT 'member',
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(user_id, company_id)
);

-- Enable RLS
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_memberships ENABLE ROW LEVEL SECURITY;

-- Function per verificare appartenenza a un'azienda
CREATE OR REPLACE FUNCTION public.user_belongs_to_company(_user_id UUID, _company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_memberships
    WHERE user_id = _user_id
      AND company_id = _company_id
  )
$$;

-- Function per ottenere le aziende dell'utente
CREATE OR REPLACE FUNCTION public.get_user_companies(_user_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT company_id
  FROM public.company_memberships
  WHERE user_id = _user_id
$$;

-- Function per verificare se l'utente è owner/admin dell'azienda
CREATE OR REPLACE FUNCTION public.is_company_admin(_user_id UUID, _company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.company_memberships
    WHERE user_id = _user_id
      AND company_id = _company_id
      AND role IN ('owner', 'admin')
  )
$$;

-- Function per verificare se è super admin (admin globale)
CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id UUID)
RETURNS BOOLEAN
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

-- Policies per companies
CREATE POLICY "Users can view their companies"
ON public.companies FOR SELECT
USING (
  id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "Super admins can create companies"
ON public.companies FOR INSERT
WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "Company admins can update their companies"
ON public.companies FOR UPDATE
USING (
  public.is_company_admin(auth.uid(), id)
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "Super admins can delete companies"
ON public.companies FOR DELETE
USING (public.is_super_admin(auth.uid()));

-- Policies per company_memberships
CREATE POLICY "Users can view memberships for their companies"
ON public.company_memberships FOR SELECT
USING (
  user_id = auth.uid()
  OR company_id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "Company admins can manage memberships"
ON public.company_memberships FOR INSERT
WITH CHECK (
  public.is_company_admin(auth.uid(), company_id)
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "Company admins can update memberships"
ON public.company_memberships FOR UPDATE
USING (
  public.is_company_admin(auth.uid(), company_id)
  OR public.is_super_admin(auth.uid())
);

CREATE POLICY "Company admins can delete memberships"
ON public.company_memberships FOR DELETE
USING (
  public.is_company_admin(auth.uid(), company_id)
  OR public.is_super_admin(auth.uid())
);

-- Trigger per updated_at
CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_company_memberships_updated_at
  BEFORE UPDATE ON public.company_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
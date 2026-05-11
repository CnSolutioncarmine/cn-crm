-- ============================================================
-- WAVE 0 — Step 2: tabelle, funzioni helper, RLS
-- ============================================================

-- 1) dottore_vendors
CREATE TABLE IF NOT EXISTS public.dottore_vendors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  zone TEXT,
  partner_di TEXT,
  default_listino TEXT NOT NULL DEFAULT 'DLL' CHECK (default_listino IN ('DLL','GRENKE')),
  extra_commission_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dottore_vendors_user_id ON public.dottore_vendors(user_id);
CREATE INDEX IF NOT EXISTS idx_dottore_vendors_active ON public.dottore_vendors(active);

-- 2) dottore_prospects
CREATE TABLE IF NOT EXISTS public.dottore_prospects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vendor_id UUID NOT NULL REFERENCES public.dottore_vendors(id) ON DELETE RESTRICT,
  business_name TEXT NOT NULL,
  vat_number TEXT,
  fiscal_code TEXT,
  legal_form TEXT CHECK (legal_form IN ('societa','professionista','ditta_individuale')),
  sector TEXT,
  address TEXT,
  city TEXT,
  province TEXT,
  zip_code TEXT,
  country TEXT NOT NULL DEFAULT 'IT',
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  pec TEXT,
  sdi_code TEXT,
  iban TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'lead' CHECK (status IN ('lead','quoted','converted','archived')),
  approved_to_crm BOOLEAN NOT NULL DEFAULT false,
  approved_to_crm_at TIMESTAMPTZ,
  linked_client_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dottore_prospects_vendor_id ON public.dottore_prospects(vendor_id);
CREATE INDEX IF NOT EXISTS idx_dottore_prospects_vat ON public.dottore_prospects(vat_number);
CREATE INDEX IF NOT EXISTS idx_dottore_prospects_status ON public.dottore_prospects(status);

-- 3) Helper SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.is_dottore_vendor(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dottore_vendors
    WHERE user_id = _user_id AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.get_dottore_vendor_id(_user_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.dottore_vendors
  WHERE user_id = _user_id AND active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.dottore_check_vat_exists(_vat TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.clients
    WHERE vat_number = _vat
  ) OR EXISTS (
    SELECT 1 FROM public.dottore_prospects
    WHERE vat_number = _vat
  );
$$;

-- 4) Trigger updated_at
DROP TRIGGER IF EXISTS trg_dottore_vendors_updated_at ON public.dottore_vendors;
CREATE TRIGGER trg_dottore_vendors_updated_at
  BEFORE UPDATE ON public.dottore_vendors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_dottore_prospects_updated_at ON public.dottore_prospects;
CREATE TRIGGER trg_dottore_prospects_updated_at
  BEFORE UPDATE ON public.dottore_prospects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) RLS
ALTER TABLE public.dottore_vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dottore_prospects ENABLE ROW LEVEL SECURITY;

-- ===== Policies dottore_vendors =====
DROP POLICY IF EXISTS "vendor_can_view_own_profile" ON public.dottore_vendors;
CREATE POLICY "vendor_can_view_own_profile"
ON public.dottore_vendors FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "vendor_can_update_own_profile" ON public.dottore_vendors;
CREATE POLICY "vendor_can_update_own_profile"
ON public.dottore_vendors FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "staff_full_access_dottore_vendors" ON public.dottore_vendors;
CREATE POLICY "staff_full_access_dottore_vendors"
ON public.dottore_vendors FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
);

-- ===== Policies dottore_prospects =====
DROP POLICY IF EXISTS "vendor_can_view_own_prospects" ON public.dottore_prospects;
CREATE POLICY "vendor_can_view_own_prospects"
ON public.dottore_prospects FOR SELECT
TO authenticated
USING (vendor_id = public.get_dottore_vendor_id(auth.uid()));

DROP POLICY IF EXISTS "vendor_can_insert_own_prospects" ON public.dottore_prospects;
CREATE POLICY "vendor_can_insert_own_prospects"
ON public.dottore_prospects FOR INSERT
TO authenticated
WITH CHECK (vendor_id = public.get_dottore_vendor_id(auth.uid()));

DROP POLICY IF EXISTS "vendor_can_update_own_prospects" ON public.dottore_prospects;
CREATE POLICY "vendor_can_update_own_prospects"
ON public.dottore_prospects FOR UPDATE
TO authenticated
USING (vendor_id = public.get_dottore_vendor_id(auth.uid()))
WITH CHECK (vendor_id = public.get_dottore_vendor_id(auth.uid()));

DROP POLICY IF EXISTS "staff_full_access_dottore_prospects" ON public.dottore_prospects;
CREATE POLICY "staff_full_access_dottore_prospects"
ON public.dottore_prospects FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
);
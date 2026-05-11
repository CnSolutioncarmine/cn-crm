-- Add sede logistica and branding fields to companies
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS sede_logistica_address TEXT,
ADD COLUMN IF NOT EXISTS sede_logistica_lat NUMERIC,
ADD COLUMN IF NOT EXISTS sede_logistica_lon NUMERIC,
ADD COLUMN IF NOT EXISTS favicon_url TEXT,
ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#3b82f6',
ADD COLUMN IF NOT EXISTS secondary_color TEXT DEFAULT '#1e40af',
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS description TEXT;

-- Add company_id to shipping_zones if not exists (check first)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'shipping_zones' AND column_name = 'company_id'
  ) THEN
    ALTER TABLE public.shipping_zones ADD COLUMN company_id UUID REFERENCES public.companies(id);
  END IF;
END $$;

-- Add company_id to shipping_zone_caps if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'shipping_zone_caps' AND column_name = 'company_id'
  ) THEN
    ALTER TABLE public.shipping_zone_caps ADD COLUMN company_id UUID REFERENCES public.companies(id);
  END IF;
END $$;

-- Update RLS policies for shipping_zones
DROP POLICY IF EXISTS "Users can view shipping zones of their companies" ON public.shipping_zones;
CREATE POLICY "Users can view shipping zones of their companies" ON public.shipping_zones
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));

DROP POLICY IF EXISTS "Company admins can manage shipping zones" ON public.shipping_zones;
CREATE POLICY "Company admins can manage shipping zones" ON public.shipping_zones
  FOR ALL USING (is_company_admin(auth.uid(), company_id));

-- Update RLS policies for shipping_zone_caps
ALTER TABLE public.shipping_zone_caps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view zone caps of their companies" ON public.shipping_zone_caps;
CREATE POLICY "Users can view zone caps of their companies" ON public.shipping_zone_caps
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));

DROP POLICY IF EXISTS "Company admins can manage zone caps" ON public.shipping_zone_caps;
CREATE POLICY "Company admins can manage zone caps" ON public.shipping_zone_caps
  FOR ALL USING (is_company_admin(auth.uid(), company_id));
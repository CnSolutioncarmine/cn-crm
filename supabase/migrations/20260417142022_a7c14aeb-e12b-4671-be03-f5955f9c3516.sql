-- =========================================================
-- Device Audit Log
-- =========================================================
CREATE TABLE IF NOT EXISTS public.device_audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mps_device_id TEXT NOT NULL,
  company_id UUID NULL,
  user_id UUID NULL,
  user_email TEXT NULL,
  action TEXT NOT NULL,
  details JSONB NULL,
  ip_address TEXT NULL,
  user_agent TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_audit_log_device ON public.device_audit_log (mps_device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_device_audit_log_company ON public.device_audit_log (company_id, created_at DESC);

ALTER TABLE public.device_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Audit logs visible to company members"
  ON public.device_audit_log
  FOR SELECT
  USING (
    company_id IS NULL OR public.user_belongs_to_company(company_id)
  );

CREATE POLICY "Authenticated users can insert audit logs"
  ON public.device_audit_log
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- =========================================================
-- Device CVE Cache (firmware vulnerability check)
-- =========================================================
CREATE TABLE IF NOT EXISTS public.device_cve_cache (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mps_device_id TEXT NOT NULL,
  company_id UUID NULL,
  firmware_version TEXT NULL,
  product_brand TEXT NULL,
  product_model TEXT NULL,
  cve_count INT NOT NULL DEFAULT 0,
  highest_severity TEXT NULL,
  vulnerabilities JSONB NULL,
  recommendation TEXT NULL,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  UNIQUE (mps_device_id)
);

CREATE INDEX IF NOT EXISTS idx_device_cve_cache_company ON public.device_cve_cache (company_id);

ALTER TABLE public.device_cve_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "CVE cache visible to company members"
  ON public.device_cve_cache
  FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Authenticated can upsert CVE cache"
  ON public.device_cve_cache
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated can update CVE cache"
  ON public.device_cve_cache
  FOR UPDATE
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

-- =========================================================
-- Device Privacy Settings
-- =========================================================
CREATE TABLE IF NOT EXISTS public.device_privacy_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mps_device_id TEXT NOT NULL UNIQUE,
  company_id UUID NULL,
  privacy_mode_enabled BOOLEAN NOT NULL DEFAULT false,
  mask_user_names BOOLEAN NOT NULL DEFAULT true,
  mask_job_names BOOLEAN NOT NULL DEFAULT true,
  mask_ip_addresses BOOLEAN NOT NULL DEFAULT false,
  updated_by UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_privacy_company ON public.device_privacy_settings (company_id);

ALTER TABLE public.device_privacy_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Privacy settings visible to company members"
  ON public.device_privacy_settings
  FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Company members can manage privacy settings"
  ON public.device_privacy_settings
  FOR ALL
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id))
  WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE TRIGGER update_device_privacy_settings_updated_at
  BEFORE UPDATE ON public.device_privacy_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
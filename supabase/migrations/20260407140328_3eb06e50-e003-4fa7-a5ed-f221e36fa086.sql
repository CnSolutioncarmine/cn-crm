
-- Add multi-site and update columns to agent_instances
ALTER TABLE public.agent_instances 
  ADD COLUMN IF NOT EXISTS site_id uuid REFERENCES public.client_locations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS latest_version text,
  ADD COLUMN IF NOT EXISTS update_channel text NOT NULL DEFAULT 'stable',
  ADD COLUMN IF NOT EXISTS update_available boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_update_check timestamptz,
  ADD COLUMN IF NOT EXISTS hmac_secret text;

-- Agent site/subnet assignments
CREATE TABLE IF NOT EXISTS public.agent_site_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  client_location_id uuid REFERENCES public.client_locations(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  subnet text NOT NULL,
  label text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agent_site_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Company members can view site assignments"
  ON public.agent_site_assignments FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "Company members can manage site assignments"
  ON public.agent_site_assignments FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Agent versions catalog
CREATE TABLE IF NOT EXISTS public.agent_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL,
  channel text NOT NULL DEFAULT 'stable',
  download_url text,
  release_notes text,
  is_latest boolean NOT NULL DEFAULT false,
  file_size_bytes bigint,
  checksum_sha256 text,
  min_version_required text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agent_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can view versions"
  ON public.agent_versions FOR SELECT TO authenticated USING (true);

-- Agent update log
CREATE TABLE IF NOT EXISTS public.agent_update_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  version_from text NOT NULL,
  version_to text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  error_message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE public.agent_update_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Company members can view update logs"
  ON public.agent_update_log FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Agent activation audit
CREATE TABLE IF NOT EXISTS public.agent_activation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  action text NOT NULL,
  ip_address text,
  user_agent text,
  details jsonb,
  performed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.agent_activation_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Company members can view activation audit"
  ON public.agent_activation_audit FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agent_site_assignments_agent ON public.agent_site_assignments(agent_instance_id);
CREATE INDEX IF NOT EXISTS idx_agent_site_assignments_company ON public.agent_site_assignments(company_id);
CREATE INDEX IF NOT EXISTS idx_agent_versions_channel ON public.agent_versions(channel, is_latest);
CREATE INDEX IF NOT EXISTS idx_agent_update_log_agent ON public.agent_update_log(agent_instance_id);
CREATE INDEX IF NOT EXISTS idx_agent_activation_audit_agent ON public.agent_activation_audit(agent_instance_id);

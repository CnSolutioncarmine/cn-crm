
-- 1. agent_device_changes table
CREATE TABLE IF NOT EXISTS public.agent_device_changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK (change_type IN ('appeared','disappeared','reappeared')),
  device_ip TEXT,
  device_mac TEXT,
  device_serial TEXT,
  device_brand TEXT,
  device_model TEXT,
  device_info JSONB DEFAULT '{}'::jsonb,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notified BOOLEAN NOT NULL DEFAULT false,
  notified_at TIMESTAMPTZ,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  acknowledged_by UUID,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_device_changes_agent ON public.agent_device_changes(agent_instance_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_device_changes_company ON public.agent_device_changes(company_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_device_changes_unnotified ON public.agent_device_changes(notified) WHERE notified = false;

ALTER TABLE public.agent_device_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view device changes of their company"
  ON public.agent_device_changes FOR SELECT
  USING (
    company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Service role can manage device changes"
  ON public.agent_device_changes FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Admins can update device changes"
  ON public.agent_device_changes FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- 2. Quarantine columns on mps_device_cache
ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS quarantine_status TEXT NOT NULL DEFAULT 'active' CHECK (quarantine_status IN ('active','ghost','dismissed')),
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS quarantined_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS quarantine_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_mps_device_cache_quarantine ON public.mps_device_cache(quarantine_status, last_seen_at);

-- Initialize last_seen_at for existing rows from last_update or updated_at
UPDATE public.mps_device_cache
SET last_seen_at = COALESCE(last_update, updated_at, cached_at, now())
WHERE last_seen_at IS NULL;

-- 3. update_schedule on agent_instances
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS update_schedule JSONB NOT NULL DEFAULT '{"enabled": false, "start_hour": 2, "end_hour": 4, "timezone": "Europe/Rome"}'::jsonb;


-- 1. agent_scan_sessions: telemetria per ogni ciclo di scansione
CREATE TABLE public.agent_scan_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  scan_mode TEXT NOT NULL DEFAULT 'full', -- 'full', 'incremental', 'manual'
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  subnets_scanned TEXT[] DEFAULT '{}',
  ips_attempted INT DEFAULT 0,
  ips_responded INT DEFAULT 0,
  printers_found INT DEFAULT 0,
  snmp_timeouts INT DEFAULT 0,
  http_errors INT DEFAULT 0,
  duration_ms INT,
  status TEXT NOT NULL DEFAULT 'running', -- 'running', 'completed', 'error'
  error_message TEXT,
  config_version TEXT,
  scan_details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_scan_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view scan sessions for their company"
  ON public.agent_scan_sessions FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- 2. agent_heartbeats_history: storico heartbeat
CREATE TABLE public.agent_heartbeats_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  hostname TEXT,
  os_info TEXT,
  agent_version TEXT,
  status TEXT DEFAULT 'online',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_heartbeats_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view heartbeat history for their company"
  ON public.agent_heartbeats_history FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- 3. mps_device_supplies_history: storico consumabili dettagliato con confidence
CREATE TABLE public.mps_device_supplies_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mps_device_id TEXT NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  agent_instance_id UUID,
  scan_session_id UUID REFERENCES public.agent_scan_sessions(id) ON DELETE SET NULL,
  supply_index INT,
  supply_description TEXT,
  supply_class INT,
  supply_type INT,
  colorant TEXT,
  level_pct INT,
  raw_level INT,
  raw_max_level INT,
  source TEXT DEFAULT 'snmp_rfc', -- 'snmp_rfc', 'snmp_enterprise', 'http_scraping'
  confidence INT DEFAULT 50, -- 0-100
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.mps_device_supplies_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view supplies history for their company"
  ON public.mps_device_supplies_history FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

CREATE INDEX idx_supplies_hist_device ON public.mps_device_supplies_history(mps_device_id, recorded_at DESC);
CREATE INDEX idx_supplies_hist_company ON public.mps_device_supplies_history(company_id, recorded_at DESC);

-- 4. Add fingerprint columns to mps_device_cache
ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS device_fingerprint TEXT,
  ADD COLUMN IF NOT EXISTS matching_confidence INT DEFAULT 100,
  ADD COLUMN IF NOT EXISTS identification_source TEXT DEFAULT 'serial';

-- 5. Add scan intelligence columns to agent_instances
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS last_full_scan_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS scan_mode TEXT DEFAULT 'full',
  ADD COLUMN IF NOT EXISTS known_ips TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS agent_config_version TEXT DEFAULT '1.0';

-- 6. Indexes for performance
CREATE INDEX idx_scan_sessions_agent ON public.agent_scan_sessions(agent_instance_id, started_at DESC);
CREATE INDEX idx_heartbeats_hist_agent ON public.agent_heartbeats_history(agent_instance_id, recorded_at DESC);

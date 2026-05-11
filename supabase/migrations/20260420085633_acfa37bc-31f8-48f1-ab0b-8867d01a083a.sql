
-- ============================================================
-- SPRINT 1 — Fondamenta backend CN Agent (10 tabelle)
-- ============================================================

-- A.1 Web Console Proxy sessions
CREATE TABLE public.agent_web_proxy_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  target_ip text NOT NULL,
  target_port integer NOT NULL DEFAULT 80,
  target_protocol text NOT NULL DEFAULT 'http' CHECK (target_protocol IN ('http','https')),
  session_token text NOT NULL UNIQUE,
  requested_by uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','closed','expired','error')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '1 hour'),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  bytes_in bigint DEFAULT 0,
  bytes_out bigint DEFAULT 0,
  request_count integer DEFAULT 0,
  last_activity_at timestamptz
);
CREATE INDEX idx_web_proxy_sessions_token ON public.agent_web_proxy_sessions(session_token);
CREATE INDEX idx_web_proxy_sessions_agent ON public.agent_web_proxy_sessions(agent_instance_id);
CREATE INDEX idx_web_proxy_sessions_expires ON public.agent_web_proxy_sessions(expires_at) WHERE status IN ('pending','active');

ALTER TABLE public.agent_web_proxy_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage web proxy sessions" ON public.agent_web_proxy_sessions FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role web proxy sessions" ON public.agent_web_proxy_sessions FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- B.1 Address books
CREATE TABLE public.printer_address_books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text,
  printer_ip text,
  device_brand text,
  device_model text,
  contacts jsonb NOT NULL DEFAULT '[]'::jsonb,
  smtp_servers jsonb DEFAULT '[]'::jsonb,
  scan_profiles jsonb DEFAULT '[]'::jsonb,
  smb_destinations jsonb DEFAULT '[]'::jsonb,
  ftp_destinations jsonb DEFAULT '[]'::jsonb,
  extraction_method text,
  total_contacts integer DEFAULT 0,
  snapshot_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_address_books_serial ON public.printer_address_books(printer_serial);
CREATE INDEX idx_address_books_company ON public.printer_address_books(company_id);
CREATE INDEX idx_address_books_snapshot ON public.printer_address_books(snapshot_at DESC);
ALTER TABLE public.printer_address_books ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage address books" ON public.printer_address_books FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role address books" ON public.printer_address_books FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- B.2 Job history
CREATE TABLE public.printer_job_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text NOT NULL,
  printer_ip text,
  job_id_native text,
  user_name text,
  document_name text,
  pages_total integer DEFAULT 0,
  pages_color integer DEFAULT 0,
  pages_mono integer DEFAULT 0,
  duplex boolean DEFAULT false,
  paper_size text,
  job_started_at timestamptz,
  job_completed_at timestamptz,
  outcome text,
  bytes_size bigint,
  gdpr_anonymized boolean NOT NULL DEFAULT false,
  source text DEFAULT 'snmp_rfc2707',
  collected_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_job_history_serial ON public.printer_job_history(printer_serial, job_completed_at DESC);
CREATE INDEX idx_job_history_company ON public.printer_job_history(company_id, job_completed_at DESC);
CREATE INDEX idx_job_history_user ON public.printer_job_history(user_name) WHERE gdpr_anonymized = false;
ALTER TABLE public.printer_job_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage job history" ON public.printer_job_history FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role job history" ON public.printer_job_history FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- B.3 Full config snapshots
CREATE TABLE public.printer_full_config_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text NOT NULL,
  printer_ip text,
  network_config jsonb DEFAULT '{}'::jsonb,
  trays_config jsonb DEFAULT '[]'::jsonb,
  protocols_enabled jsonb DEFAULT '{}'::jsonb,
  ssl_certificates jsonb DEFAULT '[]'::jsonb,
  firmware_version text,
  firmware_latest_available text,
  firmware_update_available boolean DEFAULT false,
  job_queue jsonb DEFAULT '[]'::jsonb,
  physical_ports jsonb DEFAULT '{}'::jsonb,
  raw_config jsonb,
  config_hash text,
  snapshot_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_full_config_serial ON public.printer_full_config_snapshots(printer_serial, snapshot_at DESC);
CREATE INDEX idx_full_config_company ON public.printer_full_config_snapshots(company_id);
CREATE INDEX idx_full_config_hash ON public.printer_full_config_snapshots(printer_serial, config_hash);
ALTER TABLE public.printer_full_config_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage config snapshots" ON public.printer_full_config_snapshots FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role config snapshots" ON public.printer_full_config_snapshots FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- B.4 Environmental sensors
CREATE TABLE public.printer_environmental_sensors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text NOT NULL,
  printer_ip text,
  fuser_temperature numeric,
  drum_temperature numeric,
  internal_humidity numeric,
  power_cycles integer,
  uptime_seconds bigint,
  standby_seconds bigint,
  active_seconds bigint,
  sleep_seconds bigint,
  raw_sensors jsonb DEFAULT '{}'::jsonb,
  reading_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_env_sensors_serial ON public.printer_environmental_sensors(printer_serial, reading_at DESC);
CREATE INDEX idx_env_sensors_company ON public.printer_environmental_sensors(company_id);
ALTER TABLE public.printer_environmental_sensors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read env sensors" ON public.printer_environmental_sensors FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage env sensors" ON public.printer_environmental_sensors FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role env sensors" ON public.printer_environmental_sensors FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- B.5 Native events
CREATE TABLE public.printer_native_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text NOT NULL,
  printer_ip text,
  event_type text NOT NULL,
  event_severity text DEFAULT 'info' CHECK (event_severity IN ('debug','info','warn','error','critical')),
  event_code text,
  message text,
  raw_event jsonb,
  source text DEFAULT 'syslog',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  collected_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_native_events_serial ON public.printer_native_events(printer_serial, occurred_at DESC);
CREATE INDEX idx_native_events_company ON public.printer_native_events(company_id, occurred_at DESC);
CREATE INDEX idx_native_events_severity ON public.printer_native_events(event_severity, occurred_at DESC);
CREATE INDEX idx_native_events_type ON public.printer_native_events(event_type);
ALTER TABLE public.printer_native_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read native events" ON public.printer_native_events FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage native events" ON public.printer_native_events FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role native events" ON public.printer_native_events FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- C.1-C.5 Non-printer devices
CREATE TABLE public.discovered_non_printer_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  device_category text NOT NULL CHECK (device_category IN ('voip','ip_camera','nvr','ups','nas','server','managed_switch','access_point','iot','other')),
  device_brand text,
  device_model text,
  device_serial text,
  ip_address text NOT NULL,
  mac_address text,
  hostname text,
  firmware_version text,
  status text DEFAULT 'online',
  capabilities jsonb DEFAULT '{}'::jsonb,
  last_metrics jsonb DEFAULT '{}'::jsonb,
  raw_discovery jsonb,
  first_discovered_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  is_monitored boolean DEFAULT true,
  visibility_restricted boolean DEFAULT false
);
CREATE INDEX idx_non_printer_company ON public.discovered_non_printer_devices(company_id);
CREATE INDEX idx_non_printer_category ON public.discovered_non_printer_devices(device_category);
CREATE INDEX idx_non_printer_ip ON public.discovered_non_printer_devices(ip_address);
CREATE INDEX idx_non_printer_seen ON public.discovered_non_printer_devices(last_seen_at DESC);
CREATE UNIQUE INDEX idx_non_printer_unique ON public.discovered_non_printer_devices(agent_instance_id, ip_address, COALESCE(mac_address, ''));
ALTER TABLE public.discovered_non_printer_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage non-printer devices" ON public.discovered_non_printer_devices FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Authenticated read non-sensitive devices" ON public.discovered_non_printer_devices FOR SELECT
  USING (auth.uid() IS NOT NULL AND device_category NOT IN ('ip_camera','nas','nvr'));
CREATE POLICY "Service role non-printer devices" ON public.discovered_non_printer_devices FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- D.1 Fingerprint DB
CREATE TABLE public.device_fingerprint_db (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint_hash text NOT NULL UNIQUE,
  http_banner text,
  favicon_hash text,
  tcp_signature text,
  open_ports integer[],
  snmp_sysdescr text,
  feature_vector jsonb DEFAULT '{}'::jsonb,
  guessed_brand text,
  guessed_model text,
  guessed_category text,
  confidence_score numeric DEFAULT 0,
  confirmed boolean DEFAULT false,
  confirmed_brand text,
  confirmed_model text,
  confirmed_category text,
  confirmed_by uuid,
  confirmed_at timestamptz,
  observation_count integer DEFAULT 1,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_fingerprint_hash ON public.device_fingerprint_db(fingerprint_hash);
CREATE INDEX idx_fingerprint_confirmed ON public.device_fingerprint_db(confirmed);
CREATE INDEX idx_fingerprint_brand ON public.device_fingerprint_db(confirmed_brand, confirmed_model);
ALTER TABLE public.device_fingerprint_db ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage fingerprints" ON public.device_fingerprint_db FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Authenticated read fingerprints" ON public.device_fingerprint_db FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "Service role fingerprints" ON public.device_fingerprint_db FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- D.3 Energy metrics
CREATE TABLE public.agent_energy_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id uuid REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial text,
  device_brand text,
  device_model text,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  active_hours numeric DEFAULT 0,
  standby_hours numeric DEFAULT 0,
  sleep_hours numeric DEFAULT 0,
  power_active_watts numeric,
  power_standby_watts numeric,
  power_sleep_watts numeric,
  estimated_kwh numeric DEFAULT 0,
  estimated_co2_kg numeric DEFAULT 0,
  estimated_cost_eur numeric DEFAULT 0,
  calculation_method text DEFAULT 'specs_based',
  computed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_energy_company ON public.agent_energy_metrics(company_id, period_start DESC);
CREATE INDEX idx_energy_serial ON public.agent_energy_metrics(printer_serial, period_start DESC);
ALTER TABLE public.agent_energy_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage energy metrics" ON public.agent_energy_metrics FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role) OR has_role(auth.uid(), 'responsabile_commerciale'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'responsabile_tecnico'::app_role));
CREATE POLICY "Service role energy metrics" ON public.agent_energy_metrics FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- D.5 Cross-client benchmarks
CREATE TABLE public.cross_client_benchmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_brand text NOT NULL,
  device_model text NOT NULL,
  metric_name text NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  sample_size integer NOT NULL DEFAULT 0,
  avg_value numeric,
  median_value numeric,
  p25_value numeric,
  p75_value numeric,
  p95_value numeric,
  min_value numeric,
  max_value numeric,
  unit text,
  computed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_benchmark_model ON public.cross_client_benchmarks(device_brand, device_model, metric_name, period_start DESC);
ALTER TABLE public.cross_client_benchmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read benchmarks" ON public.cross_client_benchmarks FOR SELECT
  USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage benchmarks" ON public.cross_client_benchmarks FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Service role benchmarks" ON public.cross_client_benchmarks FOR ALL
  USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

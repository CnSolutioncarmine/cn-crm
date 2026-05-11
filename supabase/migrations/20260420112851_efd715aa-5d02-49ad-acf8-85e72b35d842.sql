CREATE TABLE public.agent_security_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  agent_version TEXT,
  binary_checksum TEXT,
  binary_signature_valid BOOLEAN,
  electron_signature_valid BOOLEAN,
  tampering_detected BOOLEAN NOT NULL DEFAULT false,
  bridge_blocked_attempts INTEGER NOT NULL DEFAULT 0,
  bridge_token_rejections INTEGER NOT NULL DEFAULT 0,
  bridge_ip_pinning_violations INTEGER NOT NULL DEFAULT 0,
  bridge_rate_limited INTEGER NOT NULL DEFAULT 0,
  bridge_active_sessions INTEGER NOT NULL DEFAULT 0,
  secure_memory_active BOOLEAN NOT NULL DEFAULT false,
  cookies_encrypted_count INTEGER NOT NULL DEFAULT 0,
  zeroization_runs INTEGER NOT NULL DEFAULT 0,
  avg_cpu_percent NUMERIC(5,2),
  avg_ram_mb NUMERIC(10,2),
  peak_ram_mb NUMERIC(10,2),
  throttling_events INTEGER NOT NULL DEFAULT 0,
  scans_deferred_idle INTEGER NOT NULL DEFAULT 0,
  posture_score INTEGER,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_asr_agent ON public.agent_security_reports(agent_instance_id, reported_at DESC);
CREATE INDEX idx_asr_company ON public.agent_security_reports(company_id, reported_at DESC);
CREATE INDEX idx_asr_tampering ON public.agent_security_reports(tampering_detected) WHERE tampering_detected = true;

ALTER TABLE public.agent_security_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users view security reports"
ON public.agent_security_reports FOR SELECT TO authenticated
USING (
  company_id IN (
    SELECT (e.company_id)::uuid FROM employees e WHERE e.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Service role inserts security reports"
ON public.agent_security_reports FOR INSERT TO service_role
WITH CHECK (true);

CREATE POLICY "Admins delete security reports"
ON public.agent_security_reports FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));
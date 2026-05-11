
-- 1. Extend agent_alerts with advanced fields
ALTER TABLE public.agent_alerts 
  ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS acknowledged_by UUID,
  ADD COLUMN IF NOT EXISTS muted_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS auto_ticket_id UUID REFERENCES public.tickets(id),
  ADD COLUMN IF NOT EXISTS data_source TEXT DEFAULT 'snmp_rfc',
  ADD COLUMN IF NOT EXISTS confidence_score INTEGER,
  ADD COLUMN IF NOT EXISTS related_alert_id UUID REFERENCES public.agent_alerts(id),
  ADD COLUMN IF NOT EXISTS occurrences_count INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_occurrence_at TIMESTAMPTZ DEFAULT now();

-- 2. Alert rules table
CREATE TABLE IF NOT EXISTS public.agent_alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  rule_type TEXT NOT NULL DEFAULT 'device',
  alert_type TEXT NOT NULL,
  condition_config JSONB NOT NULL DEFAULT '{}',
  severity TEXT NOT NULL DEFAULT 'warning',
  is_active BOOLEAN DEFAULT true,
  auto_create_ticket BOOLEAN DEFAULT false,
  ticket_type TEXT,
  ticket_priority TEXT DEFAULT 'media',
  ticket_assign_to UUID,
  cooldown_minutes INTEGER DEFAULT 60,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.agent_alert_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view alert rules for their company" ON public.agent_alert_rules
  FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage alert rules for their company" ON public.agent_alert_rules
  FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- 3. Add source/confidence columns to existing supply history table
ALTER TABLE public.mps_device_supplies_history
  ADD COLUMN IF NOT EXISTS supply_color TEXT;

-- 4. Proxy audit log
CREATE TABLE IF NOT EXISTS public.agent_proxy_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  agent_instance_id UUID REFERENCES public.agent_instances(id),
  proxy_request_id UUID REFERENCES public.agent_proxy_requests(id),
  requested_by UUID,
  target_ip TEXT NOT NULL,
  target_path TEXT,
  response_size_bytes INTEGER,
  duration_ms INTEGER,
  status TEXT DEFAULT 'completed',
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.agent_proxy_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view proxy audit for their company" ON public.agent_proxy_audit_log
  FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- 5. Extend proxy requests
ALTER TABLE public.agent_proxy_requests
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_response_size INTEGER DEFAULT 512000,
  ADD COLUMN IF NOT EXISTS whitelisted BOOLEAN DEFAULT true;

-- 6. Add data_source/confidence to mps_device_cache
ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS data_source TEXT DEFAULT 'snmp_rfc',
  ADD COLUMN IF NOT EXISTS confidence_score INTEGER DEFAULT 50;

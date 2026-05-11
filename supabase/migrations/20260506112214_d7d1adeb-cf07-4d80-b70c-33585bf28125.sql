
-- Tabella eventi di transizione stato agent
CREATE TABLE IF NOT EXISTS public.agent_status_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id TEXT,
  hostname TEXT,
  from_status TEXT,
  to_status TEXT NOT NULL,
  gap_minutes INTEGER,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_status_events_agent ON public.agent_status_events(agent_instance_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_status_events_company ON public.agent_status_events(company_id, occurred_at DESC);

ALTER TABLE public.agent_status_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view status events for their company" ON public.agent_status_events
  FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id::text FROM public.employees WHERE user_id = auth.uid()));

CREATE POLICY "Service role manages status events" ON public.agent_status_events
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Email opzionale per alert offline (separato da alert_notification_emails per test)
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS offline_alert_email TEXT;

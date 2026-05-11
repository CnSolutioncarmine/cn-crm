-- jarvis_insights: alert proattivi per utente
CREATE TABLE public.jarvis_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  company_id UUID,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high')),
  subject TEXT NOT NULL,
  body TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  related_kind TEXT,
  related_id UUID,
  suggested_prompt TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','dismissed','snoozed','acted')),
  snoozed_until TIMESTAMPTZ,
  acted_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  dedupe_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_jarvis_insights_dedupe ON public.jarvis_insights(user_id, dedupe_key) WHERE status = 'active';
CREATE INDEX idx_jarvis_insights_user_active ON public.jarvis_insights(user_id, severity, created_at DESC) WHERE status = 'active';

ALTER TABLE public.jarvis_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY jarvis_insights_owner_all ON public.jarvis_insights
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_jarvis_insights_updated
  BEFORE UPDATE ON public.jarvis_insights
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- jarvis_audit: telemetria chiamate
CREATE TABLE public.jarvis_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  conversation_id UUID,
  message_id UUID,
  model TEXT,
  tokens_in INTEGER,
  tokens_out INTEGER,
  latency_ms INTEGER,
  tool_calls JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok','error','rate_limited','timeout')),
  error TEXT,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_jarvis_audit_user_created ON public.jarvis_audit(user_id, created_at DESC);
CREATE INDEX idx_jarvis_audit_status ON public.jarvis_audit(status, created_at DESC) WHERE status <> 'ok';

ALTER TABLE public.jarvis_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY jarvis_audit_owner_select ON public.jarvis_audit
  FOR SELECT USING (auth.uid() = user_id);
-- INSERT/UPDATE solo via service role (edge function), nessuna policy = solo service role
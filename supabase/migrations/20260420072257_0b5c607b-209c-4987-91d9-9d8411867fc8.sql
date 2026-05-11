-- ============================================================
-- SPRINT 1: AUTO-UPDATE REMOTO — SCHEMA
-- ============================================================

-- 1. Canali di rilascio
CREATE TABLE IF NOT EXISTS public.agent_release_channels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.agent_release_channels (name, description, priority) VALUES
  ('dev', 'Sviluppo interno - test rapidi', 1),
  ('beta', 'Beta tester - clienti pilota', 2),
  ('stable', 'Produzione - rollout pubblico', 3)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE public.agent_release_channels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read channels" ON public.agent_release_channels
  FOR SELECT USING (true);
CREATE POLICY "Service role manages channels" ON public.agent_release_channels
  FOR ALL USING (auth.role() = 'service_role');

-- 2. Chiavi pubbliche Ed25519 versionate
CREATE TABLE IF NOT EXISTS public.agent_public_keys (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key_version INTEGER NOT NULL UNIQUE,
  public_key_base64 TEXT NOT NULL,
  algorithm TEXT NOT NULL DEFAULT 'Ed25519',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rotated_at TIMESTAMPTZ
);

ALTER TABLE public.agent_public_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read agent keys" ON public.agent_public_keys
  FOR SELECT USING (true);
CREATE POLICY "Service role manages keys" ON public.agent_public_keys
  FOR ALL USING (auth.role() = 'service_role');

-- 3. Metriche update (per calcolare error rate)
CREATE TABLE IF NOT EXISTS public.agent_update_metrics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  version_from TEXT,
  version_to TEXT NOT NULL,
  channel TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'failed', 'crashed', 'rolled_back', 'skipped')),
  error_message TEXT,
  duration_ms INTEGER,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_update_metrics_version ON public.agent_update_metrics(version_to, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_update_metrics_agent ON public.agent_update_metrics(agent_instance_id, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_update_metrics_company ON public.agent_update_metrics(company_id, reported_at DESC);

ALTER TABLE public.agent_update_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read metrics of company" ON public.agent_update_metrics
  FOR SELECT USING (company_id IS NULL OR public.user_belongs_to_company(company_id));
CREATE POLICY "Service role manages metrics" ON public.agent_update_metrics
  FOR ALL USING (auth.role() = 'service_role');
CREATE POLICY "Authenticated insert metrics" ON public.agent_update_metrics
  FOR INSERT WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id));

-- 4. Audit decisioni rollout
CREATE TABLE IF NOT EXISTS public.agent_rollout_audit (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  version TEXT NOT NULL,
  channel TEXT,
  action TEXT NOT NULL,
  previous_percentage INTEGER,
  new_percentage INTEGER,
  error_rate_percent NUMERIC(5,2),
  total_agents INTEGER,
  reason TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rollout_audit_version ON public.agent_rollout_audit(version, created_at DESC);

ALTER TABLE public.agent_rollout_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated read rollout audit" ON public.agent_rollout_audit
  FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Service role manages rollout audit" ON public.agent_rollout_audit
  FOR ALL USING (auth.role() = 'service_role');

-- 5. Estensioni agent_versions
ALTER TABLE public.agent_versions
  ADD COLUMN IF NOT EXISTS signature_ed25519 TEXT,
  ADD COLUMN IF NOT EXISTS signing_key_version INTEGER,
  ADD COLUMN IF NOT EXISTS rollout_percentage INTEGER NOT NULL DEFAULT 100 CHECK (rollout_percentage BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS rollout_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS force_update BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS release_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (release_status IN ('draft', 'staged', 'rolling', 'live', 'paused', 'rolled_back')),
  ADD COLUMN IF NOT EXISTS error_threshold_percent NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  ADD COLUMN IF NOT EXISTS published_by UUID,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

-- 6. Estensione agent_instances con rollout bucket deterministico
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS rollout_bucket INTEGER;

-- Funzione per calcolare bucket da UUID (deterministico, hash 0-99)
CREATE OR REPLACE FUNCTION public.calc_rollout_bucket(_id UUID)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT (abs(hashtext(_id::text)) % 100)::INTEGER;
$$;

-- Trigger per popolare rollout_bucket alla creazione
CREATE OR REPLACE FUNCTION public.set_rollout_bucket()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.rollout_bucket IS NULL THEN
    NEW.rollout_bucket := public.calc_rollout_bucket(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_rollout_bucket ON public.agent_instances;
CREATE TRIGGER trg_set_rollout_bucket
  BEFORE INSERT ON public.agent_instances
  FOR EACH ROW
  EXECUTE FUNCTION public.set_rollout_bucket();

-- Backfill esistenti
UPDATE public.agent_instances
SET rollout_bucket = public.calc_rollout_bucket(id)
WHERE rollout_bucket IS NULL;
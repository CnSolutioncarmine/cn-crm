-- Sprint 4: Topology snapshots + traffic anomalies

-- 1. Network topology snapshots (LLDP/CDP discovery)
CREATE TABLE IF NOT EXISTS public.network_topology_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,
  source_protocol TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_topology_agent ON public.network_topology_snapshots(agent_instance_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_topology_company ON public.network_topology_snapshots(company_id, captured_at DESC);

ALTER TABLE public.network_topology_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view topology of their company"
ON public.network_topology_snapshots FOR SELECT
USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Service role manages topology"
ON public.network_topology_snapshots FOR ALL
USING (auth.role() = 'service_role');

CREATE POLICY "Authenticated users can insert topology for their company"
ON public.network_topology_snapshots FOR INSERT
WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id));

-- 2. Traffic anomalies (npcap detected anomalies)
CREATE TABLE IF NOT EXISTS public.agent_traffic_anomalies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  anomaly_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium',
  source_ip TEXT,
  destination_ip TEXT,
  destination_port INTEGER,
  protocol TEXT,
  bytes_transferred BIGINT,
  description TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  acknowledged BOOLEAN NOT NULL DEFAULT false,
  acknowledged_at TIMESTAMPTZ,
  acknowledged_by UUID,
  whitelisted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_traffic_anomalies_agent ON public.agent_traffic_anomalies(agent_instance_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_traffic_anomalies_company ON public.agent_traffic_anomalies(company_id, acknowledged, detected_at DESC);

ALTER TABLE public.agent_traffic_anomalies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view anomalies of their company"
ON public.agent_traffic_anomalies FOR SELECT
USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Users update anomalies of their company"
ON public.agent_traffic_anomalies FOR UPDATE
USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Service role manages anomalies"
ON public.agent_traffic_anomalies FOR ALL
USING (auth.role() = 'service_role');

CREATE POLICY "Authenticated users can insert anomalies for their company"
ON public.agent_traffic_anomalies FOR INSERT
WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id));
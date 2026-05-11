
-- Add ERP sync columns to clients
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS erp_external_id TEXT,
  ADD COLUMN IF NOT EXISTS erp_last_sync_at TIMESTAMPTZ;

-- Unique index per company for erp_external_id
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_erp_external_id_company 
  ON public.clients (company_id, erp_external_id) 
  WHERE erp_external_id IS NOT NULL;

-- ERP Sync Log table
CREATE TABLE IF NOT EXISTS public.erp_sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  agent_id UUID REFERENCES public.remote_agents(id),
  direction TEXT NOT NULL CHECK (direction IN ('push_to_crm', 'pull_from_crm')),
  records_synced INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,
  records_skipped INTEGER DEFAULT 0,
  errors JSONB DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

ALTER TABLE public.erp_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sync logs of their company" ON public.erp_sync_log
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Service can insert sync logs" ON public.erp_sync_log
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- ERP Field Mapping table
CREATE TABLE IF NOT EXISTS public.erp_field_mapping (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  erp_table TEXT NOT NULL DEFAULT 'anagra',
  erp_field TEXT NOT NULL,
  crm_field TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  transform_rule TEXT,
  sync_direction TEXT DEFAULT 'bidirectional' CHECK (sync_direction IN ('bidirectional', 'erp_to_crm', 'crm_to_erp')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.erp_field_mapping ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view field mappings of their company" ON public.erp_field_mapping
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage field mappings" ON public.erp_field_mapping
  FOR ALL TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id))
  WITH CHECK (public.is_company_admin(auth.uid(), company_id));

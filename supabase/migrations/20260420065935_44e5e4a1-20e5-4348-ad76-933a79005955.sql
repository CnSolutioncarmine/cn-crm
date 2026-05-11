
-- 1. agent_remote_commands
CREATE TABLE public.agent_remote_commands (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  command_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  result JSONB,
  error_message TEXT,
  requested_by UUID,
  sent_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '1 hour'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_remote_commands_agent_status ON public.agent_remote_commands(agent_instance_id, status);
CREATE INDEX idx_agent_remote_commands_company ON public.agent_remote_commands(company_id);
CREATE INDEX idx_agent_remote_commands_expires ON public.agent_remote_commands(expires_at) WHERE status IN ('pending','sent','running');

ALTER TABLE public.agent_remote_commands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view remote commands"
  ON public.agent_remote_commands FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Company members can create remote commands"
  ON public.agent_remote_commands FOR INSERT
  WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Company members can update remote commands"
  ON public.agent_remote_commands FOR UPDATE
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_agent_remote_commands_updated_at
  BEFORE UPDATE ON public.agent_remote_commands
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. agent_log_stream
CREATE TABLE public.agent_log_stream (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  log_level TEXT NOT NULL DEFAULT 'info',
  message TEXT NOT NULL,
  context JSONB,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_log_stream_agent_time ON public.agent_log_stream(agent_instance_id, logged_at DESC);
CREATE INDEX idx_agent_log_stream_expires ON public.agent_log_stream(expires_at);

ALTER TABLE public.agent_log_stream ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view log stream"
  ON public.agent_log_stream FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role can insert log stream"
  ON public.agent_log_stream FOR INSERT
  WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_log_stream;
ALTER TABLE public.agent_log_stream REPLICA IDENTITY FULL;

-- 3. agent_scan_whitelist
CREATE TABLE public.agent_scan_whitelist (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  subnet_cidr TEXT NOT NULL,
  allowed BOOLEAN NOT NULL DEFAULT true,
  description TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_scan_whitelist_agent ON public.agent_scan_whitelist(agent_instance_id);
CREATE INDEX idx_agent_scan_whitelist_company ON public.agent_scan_whitelist(company_id);

ALTER TABLE public.agent_scan_whitelist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view whitelist"
  ON public.agent_scan_whitelist FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Company members can manage whitelist"
  ON public.agent_scan_whitelist FOR ALL
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_agent_scan_whitelist_updated_at
  BEFORE UPDATE ON public.agent_scan_whitelist
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. printer_config_backups
CREATE TABLE public.printer_config_backups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  printer_serial TEXT NOT NULL,
  printer_ip TEXT,
  printer_brand TEXT,
  printer_model TEXT,
  backup_method TEXT NOT NULL DEFAULT 'snmp',
  backup_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  backup_size_bytes INTEGER,
  notes TEXT,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_printer_config_backups_serial ON public.printer_config_backups(printer_serial, captured_at DESC);
CREATE INDEX idx_printer_config_backups_company ON public.printer_config_backups(company_id);
CREATE INDEX idx_printer_config_backups_agent ON public.printer_config_backups(agent_instance_id);

ALTER TABLE public.printer_config_backups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view backups"
  ON public.printer_config_backups FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Company members can create backups"
  ON public.printer_config_backups FOR INSERT
  WITH CHECK (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Company members can delete backups"
  ON public.printer_config_backups FOR DELETE
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id) OR public.has_role(auth.uid(), 'admin'));

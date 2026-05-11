
-- Alert thresholds for configurable monitoring
CREATE TABLE public.alert_thresholds (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  threshold_type TEXT NOT NULL DEFAULT 'toner_low',
  threshold_value NUMERIC NOT NULL DEFAULT 10,
  supply_type TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  auto_order_enabled BOOLEAN NOT NULL DEFAULT false,
  notification_emails TEXT[] NULL,
  notify_whatsapp BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.alert_thresholds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own company thresholds"
  ON public.alert_thresholds FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- Fleet reports tracking
CREATE TABLE public.fleet_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL DEFAULT 'monthly',
  report_period TEXT NULL,
  client_id UUID NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  pdf_url TEXT NULL,
  sent_to_emails TEXT[] NULL,
  generated_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fleet_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own company reports"
  ON public.fleet_reports FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- Wake-on-LAN command queue
CREATE TABLE public.wol_commands (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  mps_device_id TEXT NOT NULL,
  mac_address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  requested_by UUID NULL,
  executed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.wol_commands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own company wol commands"
  ON public.wol_commands FOR ALL TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

-- Insert default thresholds template
-- (will be copied per-company when they first access settings)


-- Historical readings table
CREATE TABLE public.agent_readings_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id TEXT,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  mps_device_id TEXT,
  serial_number TEXT,
  ip_address TEXT,
  counter_mono INTEGER,
  counter_color INTEGER,
  toner_black INTEGER,
  toner_cyan INTEGER,
  toner_magenta INTEGER,
  toner_yellow INTEGER,
  drum_black INTEGER,
  drum_cyan INTEGER,
  drum_magenta INTEGER,
  drum_yellow INTEGER,
  device_status TEXT,
  reading_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_readings_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view readings history"
  ON public.agent_readings_history FOR SELECT TO authenticated
  USING (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE POLICY "Company users can insert readings"
  ON public.agent_readings_history FOR INSERT TO authenticated
  WITH CHECK (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE INDEX idx_agent_readings_device ON public.agent_readings_history(mps_device_id, reading_at DESC);
CREATE INDEX idx_agent_readings_company ON public.agent_readings_history(company_id, reading_at DESC);

-- Agent alerts table
CREATE TABLE public.agent_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id TEXT,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  mps_device_id TEXT,
  serial_number TEXT,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'warning',
  title TEXT NOT NULL,
  message TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT false,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view alerts"
  ON public.agent_alerts FOR SELECT TO authenticated
  USING (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE POLICY "Company users can update alerts"
  ON public.agent_alerts FOR UPDATE TO authenticated
  USING (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE POLICY "Company users can insert alerts"
  ON public.agent_alerts FOR INSERT TO authenticated
  WITH CHECK (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE INDEX idx_agent_alerts_company ON public.agent_alerts(company_id, created_at DESC);
CREATE INDEX idx_agent_alerts_unread ON public.agent_alerts(company_id, is_read) WHERE is_read = false;

-- Enable realtime for alerts
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_alerts;

-- Supply deliveries table
CREATE TABLE public.agent_supply_deliveries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id TEXT,
  mps_device_id TEXT,
  serial_number TEXT,
  device_model TEXT,
  device_brand TEXT,
  client_name TEXT,
  supply_type TEXT NOT NULL,
  supply_name TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT,
  scheduled_date DATE,
  delivered_date DATE,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_supply_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can view deliveries"
  ON public.agent_supply_deliveries FOR SELECT TO authenticated
  USING (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE POLICY "Company users can manage deliveries"
  ON public.agent_supply_deliveries FOR ALL TO authenticated
  USING (company_id IN (SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE TRIGGER update_agent_supply_deliveries_updated_at
  BEFORE UPDATE ON public.agent_supply_deliveries
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

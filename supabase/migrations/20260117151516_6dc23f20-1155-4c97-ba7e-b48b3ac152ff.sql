-- Tabella ordini toner automatici
CREATE TABLE public.toner_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  device_cache_id UUID REFERENCES public.mps_device_cache(id) ON DELETE SET NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  supply_type TEXT NOT NULL, -- 'toner_black', 'toner_cyan', 'toner_magenta', 'toner_yellow', 'drum', 'fuser', etc.
  supply_name TEXT,
  current_level INTEGER,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'ordered', 'shipped', 'delivered', 'cancelled'
  priority TEXT NOT NULL DEFAULT 'normal', -- 'low', 'normal', 'high', 'critical'
  auto_generated BOOLEAN DEFAULT true,
  consumable_id UUID REFERENCES public.consumables(id) ON DELETE SET NULL,
  quantity INTEGER DEFAULT 1,
  notes TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  ordered_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabella configurazione alert MPS
CREATE TABLE public.mps_alerts_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  alert_type TEXT NOT NULL, -- 'device_offline', 'toner_critical', 'toner_low', 'error', 'counter_anomaly', 'maintenance_due'
  threshold INTEGER, -- soglia percentuale o ore
  severity TEXT NOT NULL DEFAULT 'warning', -- 'info', 'warning', 'critical'
  notify_email BOOLEAN DEFAULT false,
  notify_app BOOLEAN DEFAULT true,
  auto_create_ticket BOOLEAN DEFAULT false,
  auto_create_order BOOLEAN DEFAULT false,
  recipients JSONB DEFAULT '[]'::jsonb, -- lista employee_id
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, alert_type)
);

-- Tabella log alert MPS
CREATE TABLE public.mps_alert_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  config_id UUID REFERENCES public.mps_alerts_config(id) ON DELETE SET NULL,
  alert_type TEXT NOT NULL,
  mps_device_id TEXT,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  device_name TEXT,
  message TEXT NOT NULL,
  details JSONB,
  severity TEXT NOT NULL DEFAULT 'warning',
  acknowledged BOOLEAN DEFAULT false,
  acknowledged_by UUID,
  acknowledged_at TIMESTAMPTZ,
  resolved BOOLEAN DEFAULT false,
  resolved_at TIMESTAMPTZ,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.toner_orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabella storico utilizzo MPS per analytics
CREATE TABLE public.mps_usage_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  mps_device_id TEXT,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  counter_mono_start INTEGER,
  counter_mono_end INTEGER,
  counter_color_start INTEGER,
  counter_color_end INTEGER,
  pages_mono INTEGER GENERATED ALWAYS AS (COALESCE(counter_mono_end, 0) - COALESCE(counter_mono_start, 0)) STORED,
  pages_color INTEGER GENERATED ALWAYS AS (COALESCE(counter_color_end, 0) - COALESCE(counter_color_start, 0)) STORED,
  working_days INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indici per performance
CREATE INDEX idx_toner_orders_company ON public.toner_orders(company_id);
CREATE INDEX idx_toner_orders_status ON public.toner_orders(status);
CREATE INDEX idx_toner_orders_machine ON public.toner_orders(machine_id);
CREATE INDEX idx_mps_alert_log_company ON public.mps_alert_log(company_id);
CREATE INDEX idx_mps_alert_log_acknowledged ON public.mps_alert_log(acknowledged);
CREATE INDEX idx_mps_alert_log_created ON public.mps_alert_log(created_at DESC);
CREATE INDEX idx_mps_usage_history_machine ON public.mps_usage_history(machine_id);
CREATE INDEX idx_mps_usage_history_period ON public.mps_usage_history(period_start, period_end);

-- RLS
ALTER TABLE public.toner_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mps_alerts_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mps_alert_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mps_usage_history ENABLE ROW LEVEL SECURITY;

-- Policies toner_orders
CREATE POLICY "Users can view toner orders for their company" ON public.toner_orders
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert toner orders for their company" ON public.toner_orders
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update toner orders for their company" ON public.toner_orders
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can delete toner orders for their company" ON public.toner_orders
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies mps_alerts_config
CREATE POLICY "Users can view alert configs for their company" ON public.mps_alerts_config
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert alert configs for their company" ON public.mps_alerts_config
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update alert configs for their company" ON public.mps_alerts_config
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can delete alert configs for their company" ON public.mps_alerts_config
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies mps_alert_log
CREATE POLICY "Users can view alert logs for their company" ON public.mps_alert_log
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert alert logs for their company" ON public.mps_alert_log
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update alert logs for their company" ON public.mps_alert_log
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies mps_usage_history
CREATE POLICY "Users can view usage history for their company" ON public.mps_usage_history
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert usage history for their company" ON public.mps_usage_history
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Trigger per updated_at
CREATE TRIGGER update_toner_orders_updated_at
  BEFORE UPDATE ON public.toner_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_mps_alerts_config_updated_at
  BEFORE UPDATE ON public.mps_alerts_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Inserire configurazioni alert di default (verranno create per company al primo utilizzo)
-- Non serve inserirle qui, le creeremo dinamicamente
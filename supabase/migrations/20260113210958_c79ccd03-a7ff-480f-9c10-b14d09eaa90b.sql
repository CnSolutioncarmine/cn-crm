-- =============================================
-- FASE 1: KPI AVANZATI - Tabelle statistiche
-- =============================================

-- Aggregati giornalieri statistiche ticket
CREATE TABLE public.ticket_daily_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  stat_date DATE NOT NULL,
  tickets_opened INTEGER DEFAULT 0,
  tickets_closed INTEGER DEFAULT 0,
  avg_resolution_minutes NUMERIC(10,2),
  first_fix_rate NUMERIC(5,2),
  total_labor_cost NUMERIC(12,2) DEFAULT 0,
  total_materials_cost NUMERIC(12,2) DEFAULT 0,
  sla_breached_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, stat_date)
);

-- Profitabilità cliente
CREATE TABLE public.client_profitability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  contract_revenue NUMERIC(12,2) DEFAULT 0,
  ticket_cost NUMERIC(12,2) DEFAULT 0,
  materials_cost NUMERIC(12,2) DEFAULT 0,
  labor_cost NUMERIC(12,2) DEFAULT 0,
  net_profit NUMERIC(12,2) DEFAULT 0,
  ticket_count INTEGER DEFAULT 0,
  avg_resolution_hours NUMERIC(8,2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, client_id, period_month)
);

-- Statistiche macchina mensili
CREATE TABLE public.machine_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  period_month DATE NOT NULL,
  ticket_count INTEGER DEFAULT 0,
  avg_mttr_hours NUMERIC(8,2),
  total_downtime_hours NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(12,2) DEFAULT 0,
  recurring_issues TEXT[],
  health_score INTEGER DEFAULT 100,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(company_id, machine_id, period_month)
);

-- =============================================
-- FASE 2: TICKET PREDITTIVI - Anomalie
-- =============================================

-- Rilevamento anomalie letture
CREATE TABLE public.meter_reading_anomalies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  anomaly_type TEXT NOT NULL,
  severity TEXT DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  reading_id UUID REFERENCES public.meter_readings(id) ON DELETE SET NULL,
  details JSONB,
  ticket_created BOOLEAN DEFAULT FALSE,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  acknowledged BOOLEAN DEFAULT FALSE,
  acknowledged_by UUID,
  acknowledged_at TIMESTAMP WITH TIME ZONE
);

-- Soglie per predizione
CREATE TABLE public.prediction_thresholds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  threshold_type TEXT NOT NULL,
  machine_model TEXT,
  machine_brand TEXT,
  min_value NUMERIC,
  max_value NUMERIC,
  action TEXT DEFAULT 'alert' CHECK (action IN ('alert', 'create_ticket', 'notify')),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- FASE 3: ALERT E DECISIONI
-- =============================================

-- Alert automatici sistema
CREATE TABLE public.system_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL,
  severity TEXT DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  entity_type TEXT NOT NULL,
  entity_id UUID,
  title TEXT NOT NULL,
  description TEXT,
  details JSONB,
  recommended_action TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  is_resolved BOOLEAN DEFAULT FALSE,
  resolved_action TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  read_at TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Suggerimenti decisionali
CREATE TABLE public.decision_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  suggestion_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  priority INTEGER DEFAULT 5,
  title TEXT NOT NULL,
  rationale TEXT,
  expected_impact JSONB,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'deferred')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================
-- FASE 4: WORKFLOW COMPLETO
-- =============================================

-- Template intervento guidato
CREATE TABLE public.intervention_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  machine_model TEXT,
  machine_brand TEXT,
  fault_type TEXT,
  steps JSONB NOT NULL DEFAULT '[]',
  required_parts TEXT[],
  estimated_duration_minutes INTEGER,
  documentation_links TEXT[],
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Aggiunte a tickets per fatturazione e template
ALTER TABLE public.tickets 
ADD COLUMN IF NOT EXISTS billing_status TEXT DEFAULT 'pending' CHECK (billing_status IN ('pending', 'ready', 'billed', 'excluded')),
ADD COLUMN IF NOT EXISTS billing_notes TEXT,
ADD COLUMN IF NOT EXISTS intervention_template_id UUID REFERENCES public.intervention_templates(id) ON DELETE SET NULL;

-- =============================================
-- RLS POLICIES
-- =============================================

ALTER TABLE public.ticket_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_profitability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machine_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meter_reading_anomalies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediction_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intervention_templates ENABLE ROW LEVEL SECURITY;

-- Policies per ticket_daily_stats
CREATE POLICY "Users can view their company ticket stats" ON public.ticket_daily_stats
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company ticket stats" ON public.ticket_daily_stats
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per client_profitability
CREATE POLICY "Users can view their company client profitability" ON public.client_profitability
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company client profitability" ON public.client_profitability
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per machine_stats
CREATE POLICY "Users can view their company machine stats" ON public.machine_stats
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company machine stats" ON public.machine_stats
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per meter_reading_anomalies
CREATE POLICY "Users can view their company anomalies" ON public.meter_reading_anomalies
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company anomalies" ON public.meter_reading_anomalies
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per prediction_thresholds
CREATE POLICY "Users can view their company thresholds" ON public.prediction_thresholds
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company thresholds" ON public.prediction_thresholds
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per system_alerts
CREATE POLICY "Users can view their company alerts" ON public.system_alerts
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company alerts" ON public.system_alerts
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per decision_suggestions
CREATE POLICY "Users can view their company suggestions" ON public.decision_suggestions
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company suggestions" ON public.decision_suggestions
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Policies per intervention_templates
CREATE POLICY "Users can view their company templates" ON public.intervention_templates
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can manage their company templates" ON public.intervention_templates
  FOR ALL USING (
    company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
  );

-- Indici per performance
CREATE INDEX idx_ticket_daily_stats_company_date ON public.ticket_daily_stats(company_id, stat_date);
CREATE INDEX idx_client_profitability_company_month ON public.client_profitability(company_id, period_month);
CREATE INDEX idx_machine_stats_company_month ON public.machine_stats(company_id, period_month);
CREATE INDEX idx_anomalies_machine ON public.meter_reading_anomalies(machine_id, detected_at);
CREATE INDEX idx_system_alerts_company ON public.system_alerts(company_id, is_read, created_at);
CREATE INDEX idx_decision_suggestions_company ON public.decision_suggestions(company_id, status);
CREATE INDEX idx_intervention_templates_model ON public.intervention_templates(company_id, machine_model);
-- Definizione automazioni pipeline
CREATE TABLE public.pipeline_automations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  pipeline_id UUID REFERENCES public.pipelines(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('stage_enter', 'stage_exit', 'won', 'lost', 'days_in_stage', 'value_threshold')),
  trigger_stage_id UUID REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  trigger_config JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Azioni per ogni automazione
CREATE TABLE public.automation_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id UUID REFERENCES public.pipeline_automations(id) ON DELETE CASCADE NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('send_email', 'create_task', 'notify_user', 'update_field', 'webhook')),
  action_config JSONB NOT NULL DEFAULT '{}',
  position INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Log esecuzioni automazioni
CREATE TABLE public.automation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id UUID REFERENCES public.pipeline_automations(id) ON DELETE CASCADE NOT NULL,
  opportunity_id UUID REFERENCES public.sales_opportunities(id) ON DELETE CASCADE NOT NULL,
  action_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'pending')),
  result JSONB,
  executed_at TIMESTAMPTZ DEFAULT now()
);

-- Notifiche in-app
CREATE TABLE public.user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT DEFAULT 'info' CHECK (notification_type IN ('info', 'success', 'warning', 'error')),
  link TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pipeline_automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pipeline_automations
CREATE POLICY "Users can view automations for their companies"
ON public.pipeline_automations FOR SELECT
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can create automations for their companies"
ON public.pipeline_automations FOR INSERT
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update automations for their companies"
ON public.pipeline_automations FOR UPDATE
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete automations for their companies"
ON public.pipeline_automations FOR DELETE
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- RLS Policies for automation_actions
CREATE POLICY "Users can view actions for their automations"
ON public.automation_actions FOR SELECT
USING (automation_id IN (
  SELECT id FROM public.pipeline_automations 
  WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
));

CREATE POLICY "Users can manage actions for their automations"
ON public.automation_actions FOR ALL
USING (automation_id IN (
  SELECT id FROM public.pipeline_automations 
  WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
));

-- RLS Policies for automation_logs
CREATE POLICY "Users can view logs for their automations"
ON public.automation_logs FOR SELECT
USING (automation_id IN (
  SELECT id FROM public.pipeline_automations 
  WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())
));

CREATE POLICY "System can insert logs"
ON public.automation_logs FOR INSERT
WITH CHECK (true);

-- RLS Policies for user_notifications
CREATE POLICY "Users can view their notifications"
ON public.user_notifications FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Users can update their notifications"
ON public.user_notifications FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "System can insert notifications"
ON public.user_notifications FOR INSERT
WITH CHECK (true);

-- Indexes for performance
CREATE INDEX idx_pipeline_automations_pipeline ON public.pipeline_automations(pipeline_id);
CREATE INDEX idx_pipeline_automations_trigger_stage ON public.pipeline_automations(trigger_stage_id);
CREATE INDEX idx_automation_actions_automation ON public.automation_actions(automation_id);
CREATE INDEX idx_automation_logs_automation ON public.automation_logs(automation_id);
CREATE INDEX idx_automation_logs_opportunity ON public.automation_logs(opportunity_id);
CREATE INDEX idx_user_notifications_user ON public.user_notifications(user_id);
CREATE INDEX idx_user_notifications_unread ON public.user_notifications(user_id, is_read) WHERE is_read = false;

-- Trigger to update updated_at
CREATE TRIGGER update_pipeline_automations_updated_at
BEFORE UPDATE ON public.pipeline_automations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
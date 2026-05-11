-- =====================================================
-- FASE 1: SISTEMA TICKETING ENTERPRISE - CORE DATABASE
-- =====================================================

-- 1. SLA POLICIES - Politiche SLA configurabili
CREATE TABLE public.sla_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  
  -- Tempi di prima risposta per priorità (in minuti)
  response_time_low INTEGER DEFAULT 480,        -- 8 ore
  response_time_normal INTEGER DEFAULT 240,     -- 4 ore
  response_time_high INTEGER DEFAULT 60,        -- 1 ora
  response_time_critical INTEGER DEFAULT 15,    -- 15 minuti
  
  -- Tempi di risoluzione per priorità (in minuti)
  resolution_time_low INTEGER DEFAULT 2880,       -- 48 ore
  resolution_time_normal INTEGER DEFAULT 1440,    -- 24 ore
  resolution_time_high INTEGER DEFAULT 480,       -- 8 ore
  resolution_time_critical INTEGER DEFAULT 120,   -- 2 ore
  
  -- Orari operativi
  business_hours_only BOOLEAN DEFAULT true,
  business_start TIME DEFAULT '09:00',
  business_end TIME DEFAULT '18:00',
  working_days INTEGER[] DEFAULT '{1,2,3,4,5}', -- Lun-Ven
  
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS per sla_policies
ALTER TABLE public.sla_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view SLA policies of their company"
ON public.sla_policies FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Admins can manage SLA policies"
ON public.sla_policies FOR ALL
USING (public.is_company_admin(auth.uid(), company_id));

-- 2. TICKET ROUTING RULES - Regole instradamento automatico
CREATE TABLE public.ticket_routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  priority INTEGER DEFAULT 0, -- Ordine esecuzione (più alto = prima)
  is_active BOOLEAN DEFAULT true,
  
  -- Condizioni (JSONB per flessibilità)
  conditions JSONB NOT NULL DEFAULT '[]',
  -- Esempio: [{"field": "priority", "operator": "equals", "value": "fermo_macchina"}]
  
  -- Azioni da eseguire
  actions JSONB NOT NULL DEFAULT '[]',
  -- Esempio: [{"type": "assign_to", "value": "employee_id"}]
  
  -- Statistiche
  times_matched INTEGER DEFAULT 0,
  last_matched_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ticket_routing_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view routing rules of their company"
ON public.ticket_routing_rules FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Admins can manage routing rules"
ON public.ticket_routing_rules FOR ALL
USING (public.is_company_admin(auth.uid(), company_id));

-- 3. TICKET ESCALATION RULES - Regole escalation
CREATE TABLE public.ticket_escalation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  
  -- Trigger dell'escalation
  trigger_type TEXT NOT NULL,
  -- Valori: sla_warning, sla_breach, no_response, idle_time, priority_change
  trigger_config JSONB NOT NULL DEFAULT '{}',
  -- Esempio: {"minutes_before_sla": 30, "priorities": ["alta", "fermo_macchina"]}
  
  -- Azioni
  action_type TEXT NOT NULL,
  -- Valori: notify, escalate_level, reassign, add_watcher, send_email
  action_config JSONB NOT NULL DEFAULT '{}',
  -- Esempio: {"notify_roles": ["manager"], "escalate_to_level": 2}
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ticket_escalation_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view escalation rules of their company"
ON public.ticket_escalation_rules FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Admins can manage escalation rules"
ON public.ticket_escalation_rules FOR ALL
USING (public.is_company_admin(auth.uid(), company_id));

-- 4. TICKET ACTIVITY LOG - Log completo attività
CREATE TABLE public.ticket_activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  
  action TEXT NOT NULL,
  -- Valori: created, viewed, assigned, status_changed, priority_changed, 
  -- escalated, sla_warning, sla_breached, replied, attachment_added,
  -- merged, linked, tag_added, tag_removed, closed, reopened, 
  -- routing_applied, customer_replied, internal_note
  
  actor_type TEXT NOT NULL DEFAULT 'user',
  -- Valori: system, user, customer, automation
  actor_id UUID,
  actor_name TEXT,
  
  field_changed TEXT,
  old_value TEXT,
  new_value TEXT,
  
  metadata JSONB DEFAULT '{}',
  is_internal BOOLEAN DEFAULT false, -- Note interne non visibili a cliente
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_ticket_activity_log_ticket_id ON public.ticket_activity_log(ticket_id);
CREATE INDEX idx_ticket_activity_log_created_at ON public.ticket_activity_log(created_at DESC);

ALTER TABLE public.ticket_activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view activity logs"
ON public.ticket_activity_log FOR SELECT
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can insert activity logs"
ON public.ticket_activity_log FOR INSERT
WITH CHECK (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

-- 5. KNOWLEDGE BASE ARTICLES - Base di conoscenza
CREATE TABLE public.knowledge_base_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  title TEXT NOT NULL,
  slug TEXT,
  content TEXT NOT NULL,
  excerpt TEXT, -- Riassunto breve
  
  category TEXT,
  subcategory TEXT,
  tags TEXT[] DEFAULT '{}',
  keywords TEXT[] DEFAULT '{}', -- Per matching automatico
  
  -- Relazioni
  related_ticket_types TEXT[] DEFAULT '{}',
  related_machine_brands TEXT[] DEFAULT '{}',
  related_machine_models TEXT[] DEFAULT '{}',
  
  -- Statistiche
  views_count INTEGER DEFAULT 0,
  helpful_count INTEGER DEFAULT 0,
  not_helpful_count INTEGER DEFAULT 0,
  linked_tickets_count INTEGER DEFAULT 0,
  
  -- Visibilità
  is_public BOOLEAN DEFAULT false, -- Visibile a clienti
  is_internal BOOLEAN DEFAULT true, -- Solo per tecnici
  is_draft BOOLEAN DEFAULT true,
  
  -- Audit
  created_by UUID,
  updated_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE INDEX idx_kb_articles_company ON public.knowledge_base_articles(company_id);
CREATE INDEX idx_kb_articles_tags ON public.knowledge_base_articles USING GIN(tags);
CREATE INDEX idx_kb_articles_keywords ON public.knowledge_base_articles USING GIN(keywords);

ALTER TABLE public.knowledge_base_articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view KB articles of their company"
ON public.knowledge_base_articles FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can manage KB articles"
ON public.knowledge_base_articles FOR ALL
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

-- 6. TICKET TEMPLATES - Template per ticket ricorrenti
CREATE TABLE public.ticket_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'ticket',
  color TEXT DEFAULT 'blue',
  
  -- Campi template
  ticket_type TEXT,
  priority TEXT DEFAULT 'normale',
  category TEXT,
  default_subject TEXT,
  default_description TEXT,
  default_tags TEXT[] DEFAULT '{}',
  
  -- Automazioni
  auto_assign_to UUID REFERENCES public.employees(id),
  sla_policy_id UUID REFERENCES public.sla_policies(id),
  
  -- Checklist predefinita
  checklist JSONB DEFAULT '[]',
  -- Esempio: [{"text": "Verificare alimentazione", "required": true}]
  
  is_active BOOLEAN DEFAULT true,
  usage_count INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ticket_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view templates of their company"
ON public.ticket_templates FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can manage templates"
ON public.ticket_templates FOR ALL
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

-- 7. TICKET FEEDBACK - Feedback clienti post-risoluzione
CREATE TABLE public.ticket_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE UNIQUE,
  
  -- Rating complessivo
  overall_rating INTEGER CHECK (overall_rating >= 1 AND overall_rating <= 5),
  
  -- Rating specifici
  response_time_rating INTEGER CHECK (response_time_rating >= 1 AND response_time_rating <= 5),
  resolution_quality_rating INTEGER CHECK (resolution_quality_rating >= 1 AND resolution_quality_rating <= 5),
  technician_rating INTEGER CHECK (technician_rating >= 1 AND technician_rating <= 5),
  communication_rating INTEGER CHECK (communication_rating >= 1 AND communication_rating <= 5),
  
  -- Feedback testuale
  feedback_text TEXT,
  improvement_suggestions TEXT,
  
  -- Metriche
  would_recommend BOOLEAN,
  issue_resolved_first_contact BOOLEAN,
  
  -- Metadati
  submitted_by_customer BOOLEAN DEFAULT true,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.ticket_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view feedback of their company tickets"
ON public.ticket_feedback FOR SELECT
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Anyone can insert feedback for their tickets"
ON public.ticket_feedback FOR INSERT
WITH CHECK (true);

-- 8. TICKET WATCHERS - Osservatori del ticket
CREATE TABLE public.ticket_watchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE,
  
  notification_email BOOLEAN DEFAULT true,
  notification_app BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(ticket_id, employee_id)
);

ALTER TABLE public.ticket_watchers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view watchers"
ON public.ticket_watchers FOR SELECT
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can manage watchers"
ON public.ticket_watchers FOR ALL
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

-- 9. TICKET LINKED ARTICLES - Articoli KB collegati ai ticket
CREATE TABLE public.ticket_kb_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  article_id UUID REFERENCES public.knowledge_base_articles(id) ON DELETE CASCADE,
  
  was_helpful BOOLEAN,
  linked_by UUID,
  link_type TEXT DEFAULT 'suggested', -- suggested, manual, auto
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(ticket_id, article_id)
);

ALTER TABLE public.ticket_kb_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view KB links"
ON public.ticket_kb_links FOR SELECT
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can manage KB links"
ON public.ticket_kb_links FOR ALL
USING (
  ticket_id IN (
    SELECT id FROM public.tickets 
    WHERE company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

-- 10. NUOVE COLONNE SULLA TABELLA TICKETS
-- Canale di origine
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS channel TEXT DEFAULT 'web';
-- Valori: web, email, whatsapp, phone, qr_code, api, customer_portal

-- Categoria (in aggiunta al tipo)
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS category TEXT;

-- Tags
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';

-- Impatto business
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS impact TEXT DEFAULT 'medio';

-- SLA policy
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS sla_policy_id UUID REFERENCES public.sla_policies(id);

-- Tempi SLA risposta
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS sla_response_due_at TIMESTAMPTZ;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS sla_response_met_at TIMESTAMPTZ;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS sla_response_breached BOOLEAN DEFAULT false;

-- Escalation
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS escalation_level INTEGER DEFAULT 0;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS escalated_to UUID REFERENCES public.employees(id);

-- Ticket collegati
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS parent_ticket_id UUID REFERENCES public.tickets(id);

-- Primo tempo risposta
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMPTZ;

-- Template usato
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.ticket_templates(id);

-- Checklist
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS checklist JSONB DEFAULT '[]';

-- Source metadata (info extra dal canale)
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS source_metadata JSONB DEFAULT '{}';

-- Indici per performance
CREATE INDEX IF NOT EXISTS idx_tickets_channel ON public.tickets(channel);
CREATE INDEX IF NOT EXISTS idx_tickets_tags ON public.tickets USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_tickets_escalation ON public.tickets(escalation_level) WHERE escalation_level > 0;
CREATE INDEX IF NOT EXISTS idx_tickets_sla_response ON public.tickets(sla_response_due_at) WHERE sla_response_due_at IS NOT NULL;

-- 11. TRIGGER PER ACTIVITY LOG AUTOMATICO
CREATE OR REPLACE FUNCTION public.log_ticket_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_actor_id UUID;
  v_actor_name TEXT;
BEGIN
  v_actor_id := auth.uid();
  SELECT email INTO v_actor_name FROM auth.users WHERE id = v_actor_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, new_value, metadata)
    VALUES (NEW.id, 'created', 'user', v_actor_id, v_actor_name, NEW.subject, 
            jsonb_build_object('channel', NEW.channel, 'priority', NEW.priority, 'type', NEW.ticket_type));
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Log status change
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, field_changed, old_value, new_value)
      VALUES (NEW.id, 'status_changed', 'user', v_actor_id, v_actor_name, 'status', OLD.status, NEW.status);
    END IF;

    -- Log priority change
    IF OLD.priority IS DISTINCT FROM NEW.priority THEN
      INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, field_changed, old_value, new_value)
      VALUES (NEW.id, 'priority_changed', 'user', v_actor_id, v_actor_name, 'priority', OLD.priority, NEW.priority);
    END IF;

    -- Log assignment change
    IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
      INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, field_changed, old_value, new_value, metadata)
      VALUES (NEW.id, 'assigned', 'user', v_actor_id, v_actor_name, 'assigned_to', OLD.assigned_to::TEXT, NEW.assigned_to::TEXT,
              jsonb_build_object('previous_assignee', OLD.assigned_to, 'new_assignee', NEW.assigned_to));
    END IF;

    -- Log escalation
    IF OLD.escalation_level IS DISTINCT FROM NEW.escalation_level AND NEW.escalation_level > OLD.escalation_level THEN
      INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, field_changed, old_value, new_value)
      VALUES (NEW.id, 'escalated', 'user', v_actor_id, v_actor_name, 'escalation_level', OLD.escalation_level::TEXT, NEW.escalation_level::TEXT);
    END IF;

    -- Track first response
    IF OLD.first_response_at IS NULL AND NEW.first_response_at IS NOT NULL THEN
      INSERT INTO ticket_activity_log (ticket_id, action, actor_type, actor_id, actor_name, metadata)
      VALUES (NEW.id, 'first_response', 'user', v_actor_id, v_actor_name, 
              jsonb_build_object('response_time_minutes', EXTRACT(EPOCH FROM (NEW.first_response_at - NEW.created_at))/60));
    END IF;

    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_ticket_activity_log ON public.tickets;
CREATE TRIGGER trigger_ticket_activity_log
AFTER INSERT OR UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.log_ticket_activity();

-- 12. FUNZIONE PER CALCOLARE SLA DUE DATES
CREATE OR REPLACE FUNCTION public.calculate_ticket_sla_dates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_policy sla_policies%ROWTYPE;
  v_response_minutes INTEGER;
  v_resolution_minutes INTEGER;
BEGIN
  -- Get SLA policy (use ticket's policy or company default)
  SELECT * INTO v_policy
  FROM sla_policies
  WHERE id = COALESCE(NEW.sla_policy_id, (
    SELECT id FROM sla_policies 
    WHERE company_id = NEW.company_id AND is_default = true 
    LIMIT 1
  ));

  IF v_policy.id IS NOT NULL THEN
    -- Determine times based on priority
    CASE NEW.priority
      WHEN 'bassa' THEN
        v_response_minutes := v_policy.response_time_low;
        v_resolution_minutes := v_policy.resolution_time_low;
      WHEN 'normale' THEN
        v_response_minutes := v_policy.response_time_normal;
        v_resolution_minutes := v_policy.resolution_time_normal;
      WHEN 'alta' THEN
        v_response_minutes := v_policy.response_time_high;
        v_resolution_minutes := v_policy.resolution_time_high;
      WHEN 'fermo_macchina' THEN
        v_response_minutes := v_policy.response_time_critical;
        v_resolution_minutes := v_policy.resolution_time_critical;
      ELSE
        v_response_minutes := v_policy.response_time_normal;
        v_resolution_minutes := v_policy.resolution_time_normal;
    END CASE;

    -- Set SLA due dates
    NEW.sla_response_due_at := NEW.created_at + (v_response_minutes || ' minutes')::INTERVAL;
    NEW.sla_due_at := NEW.created_at + (v_resolution_minutes || ' minutes')::INTERVAL;
    NEW.sla_policy_id := v_policy.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_calculate_sla ON public.tickets;
CREATE TRIGGER trigger_calculate_sla
BEFORE INSERT ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.calculate_ticket_sla_dates();

-- 13. FUNZIONE PER AGGIORNARE STATISTICHE KB ARTICLE
CREATE OR REPLACE FUNCTION public.update_kb_article_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE knowledge_base_articles
    SET linked_tickets_count = linked_tickets_count + 1
    WHERE id = NEW.article_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE knowledge_base_articles
    SET linked_tickets_count = GREATEST(0, linked_tickets_count - 1)
    WHERE id = OLD.article_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.was_helpful IS DISTINCT FROM OLD.was_helpful THEN
    IF NEW.was_helpful = true THEN
      UPDATE knowledge_base_articles
      SET helpful_count = helpful_count + 1
      WHERE id = NEW.article_id;
    ELSIF NEW.was_helpful = false THEN
      UPDATE knowledge_base_articles
      SET not_helpful_count = not_helpful_count + 1
      WHERE id = NEW.article_id;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trigger_kb_article_stats ON public.ticket_kb_links;
CREATE TRIGGER trigger_kb_article_stats
AFTER INSERT OR UPDATE OR DELETE ON public.ticket_kb_links
FOR EACH ROW
EXECUTE FUNCTION public.update_kb_article_stats();

-- 14. ENABLE REALTIME per ticket activity
ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_activity_log;

-- ============================================================
-- FASE 4: KB evoluta + Notifiche cliente + KPI back-office
-- ============================================================

-- 1) AI Learned Solutions: review workflow + full-text search
ALTER TABLE public.ai_learned_solutions
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('pending_review','approved','rejected','superseded')),
  ADD COLUMN IF NOT EXISTS auto_extracted_data jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS search_vector tsvector
    GENERATED ALWAYS AS (
      setweight(to_tsvector('simple', coalesce(machine_brand,'') || ' ' || coalesce(machine_model,'')), 'A') ||
      setweight(to_tsvector('simple', coalesce(problem_description,'')), 'B') ||
      setweight(to_tsvector('simple', coalesce(solution_summary,'') || ' ' || coalesce(detailed_steps,'')), 'C')
    ) STORED;

CREATE INDEX IF NOT EXISTS idx_ai_learned_solutions_search ON public.ai_learned_solutions USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_ai_learned_solutions_review_status ON public.ai_learned_solutions(review_status) WHERE review_status = 'pending_review';

-- 2) Knowledge Base versions
CREATE TABLE IF NOT EXISTS public.knowledge_base_article_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.knowledge_base_articles(id) ON DELETE CASCADE,
  version_number int NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  excerpt text,
  changed_by uuid,
  change_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(article_id, version_number)
);

ALTER TABLE public.knowledge_base_article_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "KB versions company access" ON public.knowledge_base_article_versions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.knowledge_base_articles a
            WHERE a.id = article_id AND public.user_belongs_to_company(a.company_id))
  );

-- Trigger: auto-version on KB update
CREATE OR REPLACE FUNCTION public.kb_article_create_version()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  next_ver int;
BEGIN
  IF TG_OP = 'UPDATE' AND (OLD.title IS DISTINCT FROM NEW.title OR OLD.content IS DISTINCT FROM NEW.content) THEN
    SELECT COALESCE(MAX(version_number),0)+1 INTO next_ver FROM public.knowledge_base_article_versions WHERE article_id = NEW.id;
    INSERT INTO public.knowledge_base_article_versions(article_id, version_number, title, content, excerpt, changed_by, change_summary)
    VALUES (NEW.id, next_ver, OLD.title, OLD.content, OLD.excerpt, NEW.updated_by, 'Auto snapshot pre-update');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kb_article_versioning ON public.knowledge_base_articles;
CREATE TRIGGER trg_kb_article_versioning
  BEFORE UPDATE ON public.knowledge_base_articles
  FOR EACH ROW EXECUTE FUNCTION public.kb_article_create_version();

-- 3) Client communication preferences
CREATE TABLE IF NOT EXISTS public.client_communication_prefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  company_id uuid,
  ticket_opened boolean NOT NULL DEFAULT true,
  ticket_assigned boolean NOT NULL DEFAULT true,
  technician_arriving boolean NOT NULL DEFAULT true,
  ticket_resolved boolean NOT NULL DEFAULT true,
  appointment_reminder boolean NOT NULL DEFAULT true,
  channel_email boolean NOT NULL DEFAULT true,
  channel_whatsapp boolean NOT NULL DEFAULT false,
  preferred_email text,
  preferred_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(client_id)
);
ALTER TABLE public.client_communication_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Comm prefs company access" ON public.client_communication_prefs
  FOR ALL USING (public.user_belongs_to_company(company_id));

-- 4) Client notifications queue
CREATE TABLE IF NOT EXISTS public.client_notifications_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  channel text NOT NULL DEFAULT 'email' CHECK (channel IN ('email','whatsapp','sms')),
  recipient_email text,
  recipient_phone text,
  template_name text NOT NULL,
  template_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  related_ticket_id uuid,
  related_appointment_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','suppressed','skipped')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cnq_pending ON public.client_notifications_queue(scheduled_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_cnq_company ON public.client_notifications_queue(company_id);

ALTER TABLE public.client_notifications_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Notifications queue company access" ON public.client_notifications_queue
  FOR SELECT USING (public.user_belongs_to_company(company_id));
CREATE POLICY "Service role manages queue" ON public.client_notifications_queue
  FOR ALL USING (auth.role() = 'service_role');

-- 5) RPC: enqueue client notification (respects prefs)
CREATE OR REPLACE FUNCTION public.enqueue_client_notification(
  p_client_id uuid,
  p_event_type text,
  p_template_name text,
  p_template_data jsonb DEFAULT '{}'::jsonb,
  p_ticket_id uuid DEFAULT NULL,
  p_appointment_id uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_prefs record;
  v_client record;
  v_email text;
  v_id uuid;
  v_should_send boolean := true;
BEGIN
  SELECT * INTO v_client FROM public.clients WHERE id = p_client_id;
  IF v_client IS NULL THEN RETURN NULL; END IF;

  SELECT * INTO v_prefs FROM public.client_communication_prefs WHERE client_id = p_client_id;

  -- Default ON if no prefs row
  IF v_prefs IS NOT NULL THEN
    v_should_send := CASE p_event_type
      WHEN 'ticket_opened' THEN v_prefs.ticket_opened
      WHEN 'ticket_assigned' THEN v_prefs.ticket_assigned
      WHEN 'technician_arriving' THEN v_prefs.technician_arriving
      WHEN 'ticket_resolved' THEN v_prefs.ticket_resolved
      WHEN 'appointment_reminder' THEN v_prefs.appointment_reminder
      ELSE true
    END;
    IF NOT COALESCE(v_prefs.channel_email, true) THEN v_should_send := false; END IF;
    v_email := COALESCE(NULLIF(v_prefs.preferred_email,''), v_client.email);
  ELSE
    v_email := v_client.email;
  END IF;

  IF NOT v_should_send OR v_email IS NULL OR v_email = '' THEN RETURN NULL; END IF;

  INSERT INTO public.client_notifications_queue(
    company_id, client_id, event_type, channel, recipient_email,
    template_name, template_data, related_ticket_id, related_appointment_id
  ) VALUES (
    v_client.company_id, p_client_id, p_event_type, 'email', v_email,
    p_template_name, p_template_data, p_ticket_id, p_appointment_id
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- 6) Trigger: auto-enqueue notifications on ticket lifecycle
CREATE OR REPLACE FUNCTION public.tickets_enqueue_notifications()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_data jsonb;
BEGIN
  v_data := jsonb_build_object(
    'ticket_number', NEW.ticket_number,
    'subject', NEW.subject,
    'status', NEW.status::text
  );

  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_client_notification(NEW.client_id, 'ticket_opened', 'ticket-opened', v_data, NEW.id);
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      IF NEW.status = 'assegnato' AND OLD.status <> 'assegnato' THEN
        PERFORM public.enqueue_client_notification(NEW.client_id, 'ticket_assigned', 'ticket-assigned', v_data, NEW.id);
      ELSIF NEW.status IN ('risolto','chiuso') AND OLD.status NOT IN ('risolto','chiuso') THEN
        PERFORM public.enqueue_client_notification(NEW.client_id, 'ticket_resolved', 'ticket-resolved', v_data, NEW.id);
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tickets_notifications ON public.tickets;
CREATE TRIGGER trg_tickets_notifications
  AFTER INSERT OR UPDATE OF status ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.tickets_enqueue_notifications();

-- 7) Trigger: enqueue auto-learn job on ticket close
CREATE TABLE IF NOT EXISTS public.kb_auto_learn_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','done','failed','skipped')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_kal_pending ON public.kb_auto_learn_queue(created_at) WHERE status = 'pending';
ALTER TABLE public.kb_auto_learn_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role manages kb learn queue" ON public.kb_auto_learn_queue FOR ALL USING (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION public.tickets_enqueue_auto_learn()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('risolto','chiuso')
     AND OLD.status NOT IN ('risolto','chiuso')
     AND NEW.intervention_type IS DISTINCT FROM 'installation'
     AND COALESCE(NEW.intervention_notes,'') <> '' THEN
    INSERT INTO public.kb_auto_learn_queue(ticket_id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tickets_auto_learn ON public.tickets;
CREATE TRIGGER trg_tickets_auto_learn
  AFTER UPDATE OF status ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.tickets_enqueue_auto_learn();

-- 8) Search RPCs
CREATE OR REPLACE FUNCTION public.search_kb_solutions(
  p_query text,
  p_brand text DEFAULT NULL,
  p_model text DEFAULT NULL,
  p_limit int DEFAULT 5
) RETURNS TABLE (
  id uuid,
  machine_brand text,
  machine_model text,
  problem_description text,
  solution_summary text,
  detailed_steps text,
  confidence_score numeric,
  success_count int,
  rank real
) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT s.id, s.machine_brand, s.machine_model, s.problem_description,
         s.solution_summary, s.detailed_steps, s.confidence_score, s.success_count,
         ts_rank(s.search_vector, plainto_tsquery('simple', p_query))
           + CASE WHEN p_brand IS NOT NULL AND lower(s.machine_brand) = lower(p_brand) THEN 0.5 ELSE 0 END
           + CASE WHEN p_model IS NOT NULL AND lower(s.machine_model) = lower(p_model) THEN 0.3 ELSE 0 END
           AS rank
  FROM public.ai_learned_solutions s
  WHERE s.review_status = 'approved'
    AND s.search_vector @@ plainto_tsquery('simple', p_query)
  ORDER BY rank DESC
  LIMIT p_limit;
END;
$$;

-- 9) KPI Materialized View
DROP MATERIALIZED VIEW IF EXISTS public.mv_kpi_daily;
CREATE MATERIALIZED VIEW public.mv_kpi_daily AS
SELECT
  t.company_id,
  date_trunc('day', t.opened_at)::date AS day,
  COUNT(*) AS tickets_opened,
  COUNT(*) FILTER (WHERE t.status IN ('risolto','chiuso')) AS tickets_resolved,
  COUNT(*) FILTER (WHERE t.sla_breached = true) AS sla_breached,
  AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.opened_at))/3600.0) FILTER (WHERE t.resolved_at IS NOT NULL) AS avg_resolution_hours,
  AVG(t.labor_hours) FILTER (WHERE t.labor_hours > 0) AS avg_labor_hours,
  SUM(t.labor_cost + t.parts_cost) AS total_cost,
  COUNT(DISTINCT t.assigned_to) FILTER (WHERE t.assigned_to IS NOT NULL) AS technicians_active,
  COUNT(*) FILTER (WHERE t.intervention_type = 'on_site') AS on_site_count,
  COUNT(*) FILTER (
    WHERE t.status IN ('risolto','chiuso')
      AND NOT EXISTS (
        SELECT 1 FROM public.tickets t2
        WHERE t2.client_id = t.client_id AND t2.machine_id = t.machine_id
          AND t2.id <> t.id AND t2.opened_at BETWEEN t.opened_at AND t.opened_at + interval '7 days'
      )
  ) AS first_time_fix_count
FROM public.tickets t
WHERE t.opened_at >= now() - interval '24 months'
GROUP BY t.company_id, date_trunc('day', t.opened_at)::date;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_kpi_daily_pk ON public.mv_kpi_daily(company_id, day);

CREATE OR REPLACE FUNCTION public.refresh_mv_kpi_daily()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_kpi_daily;
END;
$$;

GRANT SELECT ON public.mv_kpi_daily TO authenticated;

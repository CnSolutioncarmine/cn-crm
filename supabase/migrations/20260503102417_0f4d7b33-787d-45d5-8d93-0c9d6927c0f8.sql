
-- 1. Trigger per accodare estrazione KB su chiusura ticket
CREATE OR REPLACE FUNCTION public.enqueue_kb_auto_learn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.status IN ('chiuso','risolto'))
     AND (OLD.status IS DISTINCT FROM NEW.status)
     AND COALESCE(NEW.intervention_notes,'') <> '' THEN
    INSERT INTO public.kb_auto_learn_queue (ticket_id, status)
    VALUES (NEW.id, 'pending')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_kb_auto_learn ON public.tickets;
CREATE TRIGGER trg_enqueue_kb_auto_learn
AFTER UPDATE OF status ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.enqueue_kb_auto_learn();

-- Indice per evitare duplicati
CREATE UNIQUE INDEX IF NOT EXISTS uq_kb_queue_ticket_pending
  ON public.kb_auto_learn_queue (ticket_id)
  WHERE status IN ('pending','processing');

-- 2. Trigger per accodare notifiche email cliente
CREATE OR REPLACE FUNCTION public.enqueue_client_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_template TEXT;
  v_event TEXT;
BEGIN
  IF NEW.client_id IS NULL THEN RETURN NEW; END IF;

  IF (TG_OP = 'INSERT') THEN
    v_event := 'opened';
    v_template := 'ticket-opened';
  ELSIF (TG_OP = 'UPDATE') THEN
    IF (OLD.assigned_to IS NULL AND NEW.assigned_to IS NOT NULL) THEN
      v_event := 'assigned';
      v_template := 'ticket-assigned';
    ELSIF (NEW.status IN ('chiuso','risolto') AND OLD.status IS DISTINCT FROM NEW.status) THEN
      v_event := 'resolved';
      v_template := 'ticket-resolved';
    ELSE
      RETURN NEW;
    END IF;
  ELSE
    RETURN NEW;
  END IF;

  SELECT email INTO v_email FROM public.clients WHERE id = NEW.client_id;
  IF v_email IS NULL OR v_email = '' THEN RETURN NEW; END IF;

  INSERT INTO public.client_notifications_queue (
    company_id, client_id, event_type, channel, recipient_email,
    template_name, template_data, related_ticket_id, status, scheduled_at
  ) VALUES (
    NEW.company_id, NEW.client_id, v_event, 'email', v_email,
    v_template,
    jsonb_build_object(
      'ticket_number', NEW.ticket_number,
      'subject', NEW.subject,
      'status', NEW.status::text
    ),
    NEW.id, 'pending', now()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_client_notif_ins ON public.tickets;
CREATE TRIGGER trg_enqueue_client_notif_ins
AFTER INSERT ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.enqueue_client_notification();

DROP TRIGGER IF EXISTS trg_enqueue_client_notif_upd ON public.tickets;
CREATE TRIGGER trg_enqueue_client_notif_upd
AFTER UPDATE OF status, assigned_to ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.enqueue_client_notification();

-- Trigger per notifiche in-app al team su eventi ticket
CREATE OR REPLACE FUNCTION public.tickets_notify_team()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_assignee_user uuid;
  v_old_assignee_user uuid;
  v_creator_user uuid;
  v_link text;
  v_label_priority text;
BEGIN
  v_link := '/ticket/' || NEW.id::text;
  v_label_priority := COALESCE(NEW.priority::text, 'normale');

  -- Resolve assignee user_id
  IF NEW.assigned_to IS NOT NULL THEN
    SELECT user_id INTO v_assignee_user FROM employees WHERE id = NEW.assigned_to;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Nuovo ticket assegnato al tecnico
    IF v_assignee_user IS NOT NULL THEN
      INSERT INTO user_notifications (user_id, company_id, title, message, notification_type, link)
      VALUES (
        v_assignee_user,
        NEW.company_id,
        'Nuovo ticket assegnato: ' || NEW.ticket_number,
        COALESCE(NEW.subject, '') || ' (priorità ' || v_label_priority || ')',
        CASE WHEN NEW.priority::text = 'fermo_macchina' THEN 'warning' ELSE 'info' END,
        v_link
      );
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Cambio assegnatario
    IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to AND NEW.assigned_to IS NOT NULL THEN
      IF v_assignee_user IS NOT NULL THEN
        INSERT INTO user_notifications (user_id, company_id, title, message, notification_type, link)
        VALUES (
          v_assignee_user,
          NEW.company_id,
          'Ticket assegnato a te: ' || NEW.ticket_number,
          COALESCE(NEW.subject, ''),
          'info',
          v_link
        );
      END IF;
    END IF;

    -- Chiusura/risoluzione
    IF NEW.status::text IN ('risolto','chiuso') AND OLD.status::text NOT IN ('risolto','chiuso') THEN
      -- Notifica assegnatario (se non è lui che ha chiuso lo ricorda comunque)
      IF v_assignee_user IS NOT NULL THEN
        INSERT INTO user_notifications (user_id, company_id, title, message, notification_type, link)
        VALUES (
          v_assignee_user,
          NEW.company_id,
          'Ticket ' || NEW.status::text || ': ' || NEW.ticket_number,
          COALESCE(NEW.subject, ''),
          'success',
          v_link
        );
      END IF;
      -- Notifica creatore (se diverso)
      IF NEW.created_by IS NOT NULL AND NEW.created_by IS DISTINCT FROM v_assignee_user THEN
        INSERT INTO user_notifications (user_id, company_id, title, message, notification_type, link)
        VALUES (
          NEW.created_by,
          NEW.company_id,
          'Ticket ' || NEW.status::text || ': ' || NEW.ticket_number,
          COALESCE(NEW.subject, ''),
          'success',
          v_link
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Non bloccare mai la transazione del ticket per problemi di notifica
  RAISE WARNING 'tickets_notify_team failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tickets_notify_team ON public.tickets;
CREATE TRIGGER trg_tickets_notify_team
AFTER INSERT OR UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.tickets_notify_team();
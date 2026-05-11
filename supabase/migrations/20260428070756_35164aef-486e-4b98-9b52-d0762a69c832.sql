CREATE OR REPLACE FUNCTION public.change_ticket_appointment(
  p_ticket_id uuid,
  p_new_date date,
  p_new_time time,
  p_confirmed boolean,
  p_notes text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket tickets%ROWTYPE;
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_tech_name text;
  v_client_name text;
  v_old_str text;
  v_new_str text;
  v_action text;
  v_changed boolean := false;
  v_rt RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Utente non autenticato';
  END IF;

  SELECT * INTO v_ticket FROM public.tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket non trovato';
  END IF;

  -- Determina se ci sono cambiamenti significativi (data / orario / conferma)
  IF (v_ticket.scheduled_date IS DISTINCT FROM p_new_date)
     OR (v_ticket.scheduled_time IS DISTINCT FROM p_new_time)
     OR (COALESCE(v_ticket.appointment_confirmed, false) IS DISTINCT FROM COALESCE(p_confirmed, false)) THEN
    v_changed := true;
  END IF;

  BEGIN
    v_user_email := (current_setting('request.jwt.claims', true)::jsonb ->> 'email');
  EXCEPTION WHEN OTHERS THEN
    v_user_email := NULL;
  END;

  -- Stringhe leggibili
  v_old_str := CASE
    WHEN v_ticket.scheduled_date IS NULL THEN 'nessuno'
    ELSE to_char(v_ticket.scheduled_date, 'DD/MM/YYYY') ||
         COALESCE(' ' || to_char(v_ticket.scheduled_time, 'HH24:MI'), '') ||
         CASE WHEN v_ticket.appointment_confirmed THEN ' (confermato)' ELSE ' (da confermare)' END
  END;

  v_new_str := CASE
    WHEN p_new_date IS NULL THEN 'nessuno'
    ELSE to_char(p_new_date, 'DD/MM/YYYY') ||
         COALESCE(' ' || to_char(p_new_time, 'HH24:MI'), '') ||
         CASE WHEN COALESCE(p_confirmed, false) THEN ' (confermato)' ELSE ' (da confermare)' END
  END;

  v_action := CASE
    WHEN v_ticket.scheduled_date IS NULL AND p_new_date IS NOT NULL THEN 'impostato'
    WHEN v_ticket.scheduled_date IS NOT NULL AND p_new_date IS NULL THEN 'rimosso'
    ELSE 'modificato'
  END;

  -- Logga in storico (solo se cambia qualcosa)
  IF v_changed THEN
    INSERT INTO public.ticket_edit_history (
      ticket_id, field_name, old_value, new_value, edited_by, edited_by_email
    ) VALUES (
      p_ticket_id,
      'appointment',
      v_old_str,
      v_new_str,
      v_user_id,
      v_user_email
    );
  END IF;

  -- Aggiorna i campi appuntamento del ticket
  UPDATE public.tickets
  SET scheduled_date = p_new_date,
      scheduled_time = p_new_time,
      appointment_confirmed = CASE WHEN p_new_date IS NULL THEN false ELSE COALESCE(p_confirmed, false) END,
      appointment_notes = CASE WHEN p_new_date IS NULL THEN NULL ELSE NULLIF(btrim(COALESCE(p_notes, '')), '') END,
      updated_at = now()
  WHERE id = p_ticket_id;

  IF NOT v_changed THEN
    RETURN;
  END IF;

  -- Nome tecnico (best effort)
  SELECT btrim(COALESCE(first_name, '') || ' ' || COALESCE(last_name, ''))
  INTO v_tech_name
  FROM public.employees
  WHERE id = v_ticket.assigned_to;
  v_tech_name := COALESCE(NULLIF(v_tech_name, ''), v_user_email, 'Tecnico');

  SELECT company_name INTO v_client_name FROM public.clients WHERE id = v_ticket.client_id;

  -- Notifica Responsabili Tecnici
  FOR v_rt IN
    SELECT DISTINCT ur.user_id
    FROM public.user_roles ur
    WHERE ur.role::text = 'responsabile_tecnico'
  LOOP
    INSERT INTO public.user_notifications (
      user_id, company_id, title, message, notification_type, link
    ) VALUES (
      v_rt.user_id,
      v_ticket.company_id,
      '📅 Appuntamento ' || v_action || ' su ' || COALESCE(v_ticket.ticket_number, 'ticket'),
      format(
        '%s ha %s l''appuntamento del ticket "%s"%s. Da: %s. A: %s.',
        v_tech_name,
        v_action,
        COALESCE(v_ticket.subject, '—'),
        CASE WHEN v_client_name IS NOT NULL THEN ' (' || v_client_name || ')' ELSE '' END,
        v_old_str,
        v_new_str
      ),
      CASE WHEN v_action = 'rimosso' THEN 'warning' ELSE 'info' END,
      '/ticket/' || p_ticket_id::text
    );
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.change_ticket_appointment(uuid, date, time, boolean, text) TO authenticated;
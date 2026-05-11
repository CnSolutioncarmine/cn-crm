-- Trigger DB-side che popola ticket_edit_history per OGNI update di un ticket
-- sui campi rilevanti, includendo scheduled_date/scheduled_time/appointment_confirmed
-- che oggi non sono coperti dal client.
-- Evita duplicati: se la stessa coppia (ticket, field, new_value) è già stata
-- inserita nell'ultimo secondo (dal client), non la riscrive.

CREATE OR REPLACE FUNCTION public.log_ticket_edit_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_user_email text;
  v_field text;
  v_old text;
  v_new text;
  v_already_logged boolean;
  -- Campi tracciati: stessa lista usata dal client + scheduling
  tracked_fields text[] := ARRAY[
    'subject', 'description', 'priority', 'status',
    'assigned_to', 'machine_id', 'client_id', 'client_location_id',
    'contract_id', 'intervention_type', 'ticket_type', 'notes',
    'scheduled_date', 'scheduled_time', 'appointment_confirmed'
  ];
BEGIN
  -- Tentativo di estrarre user da JWT (fallback null per chiamate service-role / trigger)
  BEGIN
    v_user_id := auth.uid();
  EXCEPTION WHEN OTHERS THEN
    v_user_id := NULL;
  END;

  BEGIN
    v_user_email := COALESCE(
      (current_setting('request.jwt.claims', true)::jsonb ->> 'email'),
      NULL
    );
  EXCEPTION WHEN OTHERS THEN
    v_user_email := NULL;
  END;

  FOREACH v_field IN ARRAY tracked_fields LOOP
    EXECUTE format('SELECT ($1).%I::text, ($2).%I::text', v_field, v_field)
      INTO v_old, v_new
      USING OLD, NEW;

    -- Skip se nessun cambiamento (NULL-safe)
    IF v_old IS NOT DISTINCT FROM v_new THEN
      CONTINUE;
    END IF;

    -- Skip se lo stesso evento è già stato loggato dal client < 2 secondi fa
    -- per evitare doppione su useUpdateTicket
    SELECT EXISTS (
      SELECT 1 FROM public.ticket_edit_history
      WHERE ticket_id = NEW.id
        AND field_name = v_field
        AND new_value IS NOT DISTINCT FROM v_new
        AND created_at > (now() - interval '2 seconds')
    ) INTO v_already_logged;

    IF v_already_logged THEN
      CONTINUE;
    END IF;

    INSERT INTO public.ticket_edit_history (
      ticket_id, field_name, old_value, new_value, edited_by, edited_by_email
    ) VALUES (
      NEW.id, v_field, v_old, v_new, v_user_id, v_user_email
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_ticket_edit_history ON public.tickets;

CREATE TRIGGER trg_log_ticket_edit_history
AFTER UPDATE ON public.tickets
FOR EACH ROW
EXECUTE FUNCTION public.log_ticket_edit_history();
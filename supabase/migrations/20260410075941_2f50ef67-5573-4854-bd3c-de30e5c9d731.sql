CREATE OR REPLACE FUNCTION public.enforce_ticket_state_machine()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NOT validate_ticket_transition(
      COALESCE(NEW.ticket_category::text, 'ticket'),
      OLD.status::text,
      NEW.status::text
    ) THEN
      RAISE EXCEPTION 'Transizione di stato non consentita: % → % per categoria %',
        OLD.status, NEW.status, COALESCE(NEW.ticket_category::text, 'ticket');
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

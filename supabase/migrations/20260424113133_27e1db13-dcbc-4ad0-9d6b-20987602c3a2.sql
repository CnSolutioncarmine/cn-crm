
CREATE OR REPLACE FUNCTION public.validate_ticket_transition(p_category text, p_old_status text, p_new_status text)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed BOOLEAN := false;
BEGIN
  IF p_old_status = p_new_status THEN RETURN true; END IF;

  IF p_category = 'log' THEN
    v_allowed := CASE
      WHEN p_old_status = 'aperto' AND p_new_status IN ('assegnato','in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'assegnato' AND p_new_status IN ('in_lavorazione','aperto','chiuso') THEN true
      -- Aggiunto: rollback da in_lavorazione → aperto/assegnato per annullamento avvio
      WHEN p_old_status = 'in_lavorazione' AND p_new_status IN ('aperto','assegnato','in_attesa_ricambi','risolto','chiuso') THEN true
      WHEN p_old_status = 'in_attesa_ricambi' AND p_new_status IN ('in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'risolto' AND p_new_status = 'chiuso' THEN true
      ELSE false
    END;
  ELSIF p_category = 'attivita' THEN
    v_allowed := CASE
      WHEN p_old_status = 'aperto' AND p_new_status IN ('assegnato','in_lavorazione','chiuso') THEN true
      WHEN p_old_status = 'assegnato' AND p_new_status IN ('in_lavorazione','aperto','chiuso') THEN true
      -- Aggiunto: rollback da in_lavorazione → aperto/assegnato per annullamento avvio
      WHEN p_old_status = 'in_lavorazione' AND p_new_status IN ('aperto','assegnato','in_attesa_ricambi','chiuso') THEN true
      WHEN p_old_status = 'in_attesa_ricambi' AND p_new_status IN ('in_lavorazione','chiuso') THEN true
      ELSE false
    END;
  ELSE
    v_allowed := true;
  END IF;

  RETURN v_allowed;
END;
$function$;

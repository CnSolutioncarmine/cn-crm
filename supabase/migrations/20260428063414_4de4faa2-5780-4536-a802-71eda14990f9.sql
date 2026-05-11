
ALTER TABLE public.ticket_edit_history
  ADD COLUMN IF NOT EXISTS change_reason text;

CREATE OR REPLACE FUNCTION public.change_ticket_contract(
  p_ticket_id uuid,
  p_new_contract_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket tickets%ROWTYPE;
  v_old_contract_number text;
  v_new_contract_number text;
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_rt RECORD;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Utente non autenticato';
  END IF;

  IF p_reason IS NULL OR length(btrim(p_reason)) < 5 THEN
    RAISE EXCEPTION 'Motivazione obbligatoria (min 5 caratteri)';
  END IF;

  SELECT * INTO v_ticket FROM public.tickets WHERE id = p_ticket_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ticket non trovato';
  END IF;

  IF v_ticket.contract_id IS NOT DISTINCT FROM p_new_contract_id THEN
    RETURN; -- Nessuna modifica
  END IF;

  SELECT contract_number INTO v_old_contract_number FROM public.contracts WHERE id = v_ticket.contract_id;
  SELECT contract_number INTO v_new_contract_number FROM public.contracts WHERE id = p_new_contract_id;

  BEGIN
    v_user_email := (current_setting('request.jwt.claims', true)::jsonb ->> 'email');
  EXCEPTION WHEN OTHERS THEN
    v_user_email := NULL;
  END;

  -- Logga in storico con motivazione (prima dell'update per evitare il dedup del trigger)
  INSERT INTO public.ticket_edit_history (
    ticket_id, field_name, old_value, new_value, edited_by, edited_by_email, change_reason
  ) VALUES (
    p_ticket_id,
    'contract_id',
    COALESCE(v_old_contract_number, v_ticket.contract_id::text),
    COALESCE(v_new_contract_number, p_new_contract_id::text),
    v_user_id,
    v_user_email,
    btrim(p_reason)
  );

  -- Aggiorna ticket (il trigger di edit_history salterà la riga duplicata grazie al dedup di 2 secondi)
  UPDATE public.tickets
  SET contract_id = p_new_contract_id,
      updated_at = now()
  WHERE id = p_ticket_id;

  -- Notifica i Responsabili Tecnici dell'azienda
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
      '🔄 Cambio contratto su ticket',
      format(
        'Il tecnico ha cambiato il contratto del ticket "%s": da %s a %s. Motivo: %s',
        COALESCE(v_ticket.subject, '—'),
        COALESCE(v_old_contract_number, 'nessuno'),
        COALESCE(v_new_contract_number, 'nessuno'),
        btrim(p_reason)
      ),
      'warning',
      '/ticket/' || p_ticket_id::text
    );
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.change_ticket_contract(uuid, uuid, text) TO authenticated;

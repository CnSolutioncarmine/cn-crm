CREATE OR REPLACE FUNCTION public.create_ticket_from_qr(
  p_short_code text,
  p_token text,
  p_problem_type text,
  p_priority text,
  p_description text,
  p_requester_name text,
  p_requester_phone text,
  p_requester_email text,
  p_preferred_window text DEFAULT NULL::text,
  p_attachments jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_label public.printer_qr_labels;
  v_ticket_id UUID;
  v_ticket_number TEXT;
  v_year INT;
  v_seq INT;
  v_subject TEXT;
  v_full_desc TEXT;
  v_priority_enum public.ticket_priority;
BEGIN
  SELECT * INTO v_label FROM public.printer_qr_labels WHERE short_code = upper(p_short_code) LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR non trovato';
  END IF;
  IF v_label.access_token <> p_token THEN
    RAISE EXCEPTION 'Token non valido';
  END IF;
  IF v_label.status <> 'assegnato' THEN
    RAISE EXCEPTION 'QR non assegnato a una stampante';
  END IF;
  IF v_label.client_id IS NULL THEN
    RAISE EXCEPTION 'QR senza cliente associato';
  END IF;

  v_year := EXTRACT(YEAR FROM now())::INT;

  -- Reuse existing ticket numbering sequence pattern (LNNNNN/YYYY)
  SELECT COALESCE(MAX(
    CASE WHEN ticket_number ~ ('^L[0-9]+/' || v_year::text || '$')
         THEN substring(ticket_number from 'L([0-9]+)/')::INT
         ELSE 0 END
  ), 0) + 1
  INTO v_seq
  FROM public.tickets;

  v_ticket_number := 'L' || lpad(v_seq::text, 5, '0') || '/' || v_year::text;

  v_subject := '[QR ' || v_label.short_code || '] ' || COALESCE(p_problem_type, 'Richiesta assistenza');

  v_full_desc := COALESCE(p_description, '') ||
    E'\n\n— Apertura via QR Code —' ||
    E'\nCodice QR: ' || v_label.short_code ||
    E'\nTipo problema: ' || COALESCE(p_problem_type, '-') ||
    CASE WHEN p_preferred_window IS NOT NULL THEN E'\nFascia preferita: ' || p_preferred_window ELSE '' END ||
    CASE WHEN jsonb_array_length(p_attachments) > 0 THEN
      E'\nAllegati:' || (
        SELECT string_agg(E'\n- ' || (a->>'url'), '') FROM jsonb_array_elements(p_attachments) a
      )
    ELSE '' END;

  -- Map UI priority -> ticket_priority enum (bassa, normale, alta, fermo_macchina)
  v_priority_enum := CASE lower(COALESCE(p_priority, 'normale'))
    WHEN 'fermo_macchina' THEN 'fermo_macchina'::public.ticket_priority
    WHEN 'fermo macchina' THEN 'fermo_macchina'::public.ticket_priority
    WHEN 'critica'        THEN 'fermo_macchina'::public.ticket_priority
    WHEN 'alta'           THEN 'alta'::public.ticket_priority
    WHEN 'normale'        THEN 'normale'::public.ticket_priority
    WHEN 'media'          THEN 'normale'::public.ticket_priority
    WHEN 'bassa'          THEN 'bassa'::public.ticket_priority
    ELSE 'normale'::public.ticket_priority
  END;

  INSERT INTO public.tickets (
    company_id, client_id, machine_id, client_location_id, contract_id,
    ticket_number, subject, description, status, priority,
    channel, requester_name, requester_phone, requester_email
  ) VALUES (
    v_label.company_id, v_label.client_id, v_label.machine_id, v_label.client_location_id, v_label.contract_id,
    v_ticket_number, v_subject, v_full_desc, 'aperto', v_priority_enum,
    'qr_code', p_requester_name, p_requester_phone, p_requester_email
  ) RETURNING id INTO v_ticket_id;

  RETURN jsonb_build_object(
    'ticket_id', v_ticket_id,
    'ticket_number', v_ticket_number
  );
END;
$function$;
-- Remove duplicate ticket notification triggers
DROP TRIGGER IF EXISTS trg_enqueue_client_notif_ins ON public.tickets;
DROP TRIGGER IF EXISTS trg_enqueue_client_notif_upd ON public.tickets;

-- Hard guard: prevent duplicate notifications for the same (ticket, template, event)
-- A ticket can only be opened/assigned/resolved once - any second insert is a duplicate.
-- We delete existing duplicates first, keeping the earliest job per group.
DELETE FROM public.client_notifications_queue q
USING (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY related_ticket_id, template_name, event_type
      ORDER BY created_at
    ) AS rn
  FROM public.client_notifications_queue
  WHERE related_ticket_id IS NOT NULL
) d
WHERE q.id = d.id AND d.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_cnq_ticket_event
  ON public.client_notifications_queue (related_ticket_id, template_name, event_type)
  WHERE related_ticket_id IS NOT NULL;

-- Make the RPC tolerant to concurrent inserts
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
  )
  ON CONFLICT (related_ticket_id, template_name, event_type)
    WHERE related_ticket_id IS NOT NULL
    DO NOTHING
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
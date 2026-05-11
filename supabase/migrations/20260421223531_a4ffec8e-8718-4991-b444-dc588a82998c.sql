
DO $$
BEGIN
  -- Annulla la sessione
  UPDATE public.intervention_sessions
  SET status = 'cancelled',
      cancellation_reason = 'Annullato su richiesta operatore',
      cancelled_at = now(),
      ended_at = COALESCE(ended_at, now())
  WHERE id = 'de8836ee-2cde-4dd5-ab9f-4afa94c4cf03';

  -- Disabilita trigger di protezione per riapertura puntuale
  ALTER TABLE public.tickets DISABLE TRIGGER trg_protect_closed_log;
  ALTER TABLE public.tickets DISABLE TRIGGER trg_enforce_state_machine;

  UPDATE public.tickets
  SET status = 'aperto',
      closed_at = NULL,
      resolved_at = NULL
  WHERE id = 'ce60ce48-2166-46c6-bc58-943c3dc51ef8';

  ALTER TABLE public.tickets ENABLE TRIGGER trg_protect_closed_log;
  ALTER TABLE public.tickets ENABLE TRIGGER trg_enforce_state_machine;
END $$;

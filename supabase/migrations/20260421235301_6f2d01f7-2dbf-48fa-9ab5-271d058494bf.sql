-- Tabella per le bozze dei ticket di assistenza pubblica (compilazione QR)
CREATE TABLE public.printer_qr_ticket_drafts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  short_code TEXT NOT NULL,
  draft_token TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_step TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX idx_printer_qr_ticket_drafts_short_code ON public.printer_qr_ticket_drafts (short_code);
CREATE INDEX idx_printer_qr_ticket_drafts_expires_at ON public.printer_qr_ticket_drafts (expires_at);

-- RLS: nessun accesso diretto dai client (solo via edge function service role)
ALTER TABLE public.printer_qr_ticket_drafts ENABLE ROW LEVEL SECURITY;

-- Solo gli admin possono ispezionare le bozze dal CRM (no insert/update da utente)
CREATE POLICY "Admins can view drafts"
ON public.printer_qr_ticket_drafts
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Trigger updated_at
CREATE TRIGGER update_printer_qr_ticket_drafts_updated_at
BEFORE UPDATE ON public.printer_qr_ticket_drafts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per cancellare bozze scadute (chiamata su lookup)
CREATE OR REPLACE FUNCTION public.cleanup_expired_qr_drafts()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.printer_qr_ticket_drafts WHERE expires_at < now();
$$;
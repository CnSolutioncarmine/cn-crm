ALTER TABLE public.qr_assistance_events
  ADD COLUMN IF NOT EXISTS user_id UUID,
  ADD COLUMN IF NOT EXISTS session_id TEXT;

CREATE INDEX IF NOT EXISTS idx_qr_assistance_events_session_id
  ON public.qr_assistance_events (session_id);
CREATE INDEX IF NOT EXISTS idx_qr_assistance_events_user_id
  ON public.qr_assistance_events (user_id);

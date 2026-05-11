-- Tracking events for the public QR assistance funnel
CREATE TABLE IF NOT EXISTS public.qr_assistance_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  short_code TEXT,
  event_type TEXT NOT NULL,
  ticket_id UUID,
  ticket_number TEXT,
  problem_type TEXT,
  priority TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_assistance_events_created_at
  ON public.qr_assistance_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qr_assistance_events_short_code
  ON public.qr_assistance_events (short_code);
CREATE INDEX IF NOT EXISTS idx_qr_assistance_events_event_type
  ON public.qr_assistance_events (event_type);

ALTER TABLE public.qr_assistance_events ENABLE ROW LEVEL SECURITY;

-- Anyone (including anonymous public visitors) can insert an event
CREATE POLICY "Public can log QR assistance events"
ON public.qr_assistance_events
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Only authenticated staff (any logged-in CRM user) can read events
CREATE POLICY "Authenticated users can read QR assistance events"
ON public.qr_assistance_events
FOR SELECT
TO authenticated
USING (true);

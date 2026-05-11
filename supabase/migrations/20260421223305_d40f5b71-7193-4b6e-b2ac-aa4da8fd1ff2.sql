
ALTER TABLE public.intervention_sessions
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES public.employees(id);

CREATE INDEX IF NOT EXISTS idx_intervention_sessions_status ON public.intervention_sessions(status);
CREATE INDEX IF NOT EXISTS idx_intervention_sessions_ticket_status ON public.intervention_sessions(ticket_id, status);

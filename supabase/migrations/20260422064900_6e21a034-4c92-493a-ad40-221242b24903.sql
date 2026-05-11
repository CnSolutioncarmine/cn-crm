
-- Telemetry table for technician app events
CREATE TABLE public.tecnico_app_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  event_category TEXT NOT NULL DEFAULT 'general',
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  is_online BOOLEAN DEFAULT true,
  app_version TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tecnico_app_events_employee ON public.tecnico_app_events(employee_id, created_at DESC);
CREATE INDEX idx_tecnico_app_events_name ON public.tecnico_app_events(event_name, created_at DESC);
CREATE INDEX idx_tecnico_app_events_ticket ON public.tecnico_app_events(ticket_id) WHERE ticket_id IS NOT NULL;
CREATE INDEX idx_tecnico_app_events_created ON public.tecnico_app_events(created_at DESC);

ALTER TABLE public.tecnico_app_events ENABLE ROW LEVEL SECURITY;

-- Technicians can insert their own events
CREATE POLICY "Tecnici possono inserire propri eventi"
ON public.tecnico_app_events
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Technicians can view their own events
CREATE POLICY "Tecnici vedono propri eventi"
ON public.tecnico_app_events
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Admins / responsabili can view all
CREATE POLICY "Admin vedono tutti eventi tecnico"
ON public.tecnico_app_events
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR
  has_role(auth.uid(), 'responsabile_tecnico'::app_role)
);

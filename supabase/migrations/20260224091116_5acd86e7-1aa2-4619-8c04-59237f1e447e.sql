
CREATE TABLE public.ticket_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'secondary' CHECK (role IN ('primary', 'secondary')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(ticket_id, employee_id)
);

ALTER TABLE public.ticket_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view ticket assignments"
  ON public.ticket_assignments FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert ticket assignments"
  ON public.ticket_assignments FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update ticket assignments"
  ON public.ticket_assignments FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete ticket assignments"
  ON public.ticket_assignments FOR DELETE TO authenticated
  USING (true);

CREATE INDEX idx_ticket_assignments_ticket ON public.ticket_assignments(ticket_id);
CREATE INDEX idx_ticket_assignments_employee ON public.ticket_assignments(employee_id);

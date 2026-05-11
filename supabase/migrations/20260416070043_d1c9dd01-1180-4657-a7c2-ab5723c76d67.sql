
CREATE TABLE public.ticket_edit_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  edited_by UUID REFERENCES auth.users(id),
  edited_by_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_ticket_edit_history_ticket ON public.ticket_edit_history(ticket_id);
CREATE INDEX idx_ticket_edit_history_created ON public.ticket_edit_history(created_at DESC);

ALTER TABLE public.ticket_edit_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view ticket edit history"
  ON public.ticket_edit_history FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert ticket edit history"
  ON public.ticket_edit_history FOR INSERT
  TO authenticated
  WITH CHECK (true);

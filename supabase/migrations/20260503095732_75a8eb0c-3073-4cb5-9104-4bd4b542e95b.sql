
CREATE TABLE IF NOT EXISTS public.tecnico_junior_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  technician_id uuid NOT NULL,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  related_ticket_ids uuid[] DEFAULT '{}',
  helpful_rating smallint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tjs_ticket ON public.tecnico_junior_sessions(ticket_id);
CREATE INDEX IF NOT EXISTS idx_tjs_tech ON public.tecnico_junior_sessions(technician_id);

ALTER TABLE public.tecnico_junior_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tjs_select_company" ON public.tecnico_junior_sessions
  FOR SELECT USING (user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "tjs_insert_self" ON public.tecnico_junior_sessions
  FOR INSERT WITH CHECK (
    user_belongs_to_company(auth.uid(), company_id)
    AND technician_id = auth.uid()
  );

CREATE POLICY "tjs_update_owner_or_admin" ON public.tecnico_junior_sessions
  FOR UPDATE USING (
    technician_id = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'responsabile_tecnico'::app_role)
  );

CREATE TRIGGER trg_tjs_updated_at
  BEFORE UPDATE ON public.tecnico_junior_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

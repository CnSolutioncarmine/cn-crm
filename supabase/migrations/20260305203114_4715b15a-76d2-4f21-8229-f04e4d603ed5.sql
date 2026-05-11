
-- Extend checklist_templates for machine model scope
ALTER TABLE public.checklist_templates ADD COLUMN IF NOT EXISTS model_id uuid REFERENCES public.machine_models(id) ON DELETE SET NULL;
ALTER TABLE public.checklist_templates ADD COLUMN IF NOT EXISTS checklist_scope text NOT NULL DEFAULT 'ticket_type';

-- ticket_checklist_results table
CREATE TABLE public.ticket_checklist_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES public.tickets(id) ON DELETE CASCADE NOT NULL,
  checklist_template_id uuid REFERENCES public.checklist_templates(id) ON DELETE SET NULL,
  item_id text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  notes text,
  completed_at timestamptz,
  completed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ticket_checklist_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can manage checklist results" ON public.ticket_checklist_results
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.tickets t
    WHERE t.id = ticket_id
    AND public.user_belongs_to_company(auth.uid(), t.company_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.tickets t
    WHERE t.id = ticket_id
    AND public.user_belongs_to_company(auth.uid(), t.company_id)
  ));

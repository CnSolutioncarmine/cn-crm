
-- Create recurring_ticket_schedules table
CREATE TABLE public.recurring_ticket_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.ticket_templates(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  frequency TEXT NOT NULL DEFAULT 'monthly',
  day_of_week INTEGER,
  day_of_month INTEGER DEFAULT 1,
  preferred_time TIME DEFAULT '09:00',
  subject TEXT NOT NULL,
  description TEXT,
  ticket_type TEXT DEFAULT 'on_site',
  priority TEXT DEFAULT 'normale',
  estimated_duration INTEGER DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  next_occurrence DATE NOT NULL,
  last_generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.recurring_ticket_schedules ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view recurring schedules in their company"
  ON public.recurring_ticket_schedules FOR SELECT
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can create recurring schedules in their company"
  ON public.recurring_ticket_schedules FOR INSERT
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update recurring schedules in their company"
  ON public.recurring_ticket_schedules FOR UPDATE
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete recurring schedules in their company"
  ON public.recurring_ticket_schedules FOR DELETE
  USING (public.user_belongs_to_company(auth.uid(), company_id));

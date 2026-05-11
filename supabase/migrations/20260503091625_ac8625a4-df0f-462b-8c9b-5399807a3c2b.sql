
CREATE TABLE public.tecnico_error_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  user_id UUID NOT NULL,
  ticket_id UUID,
  log_id UUID,
  phase TEXT NOT NULL,
  error_message TEXT NOT NULL,
  error_code TEXT,
  context JSONB DEFAULT '{}'::jsonb,
  user_agent TEXT,
  online_status BOOLEAN DEFAULT true,
  resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tecnico_error_log_company ON public.tecnico_error_log(company_id, created_at DESC);
CREATE INDEX idx_tecnico_error_log_ticket ON public.tecnico_error_log(ticket_id) WHERE ticket_id IS NOT NULL;
CREATE INDEX idx_tecnico_error_log_unresolved ON public.tecnico_error_log(company_id, resolved) WHERE resolved = false;

ALTER TABLE public.tecnico_error_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view tech errors"
  ON public.tecnico_error_log FOR SELECT
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company members can insert tech errors"
  ON public.tecnico_error_log FOR INSERT
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id) AND user_id = auth.uid());

CREATE POLICY "Managers can update tech errors"
  ON public.tecnico_error_log FOR UPDATE
  USING (
    public.user_belongs_to_company(auth.uid(), company_id)
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'responsabile_tecnico'::app_role)
    )
  );

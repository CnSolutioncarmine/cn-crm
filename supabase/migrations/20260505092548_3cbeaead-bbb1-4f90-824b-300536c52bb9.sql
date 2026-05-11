
-- Cronologia versioni delle note delle sessioni di intervento
CREATE TABLE IF NOT EXISTS public.intervention_session_notes_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.intervention_sessions(id) ON DELETE CASCADE,
  company_id uuid,
  notes text,
  previous_notes text,
  changed_by_employee_id uuid,
  changed_by_user_id uuid,
  source text NOT NULL DEFAULT 'auto',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_isnh_session ON public.intervention_session_notes_history(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_isnh_company ON public.intervention_session_notes_history(company_id);

ALTER TABLE public.intervention_session_notes_history ENABLE ROW LEVEL SECURITY;

-- Lettura: utenti che appartengono alla stessa company della sessione
CREATE POLICY "isnh_select_same_company"
ON public.intervention_session_notes_history
FOR SELECT
TO authenticated
USING (
  company_id IS NOT NULL AND public.user_belongs_to_company(company_id)
);

-- Insert manuale (rollback) consentita a chi appartiene alla company
CREATE POLICY "isnh_insert_same_company"
ON public.intervention_session_notes_history
FOR INSERT
TO authenticated
WITH CHECK (
  company_id IS NOT NULL AND public.user_belongs_to_company(company_id)
);

-- Trigger: registra una nuova versione quando le note cambiano
CREATE OR REPLACE FUNCTION public.log_intervention_session_notes_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  IF (COALESCE(NEW.notes, '') IS DISTINCT FROM COALESCE(OLD.notes, '')) THEN
    SELECT id INTO v_employee_id FROM public.employees WHERE user_id = auth.uid() LIMIT 1;
    INSERT INTO public.intervention_session_notes_history (
      session_id, company_id, notes, previous_notes,
      changed_by_employee_id, changed_by_user_id, source
    ) VALUES (
      NEW.id, NEW.company_id, NEW.notes, OLD.notes,
      v_employee_id, auth.uid(), 'auto'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_intervention_session_notes ON public.intervention_sessions;
CREATE TRIGGER trg_log_intervention_session_notes
AFTER UPDATE OF notes ON public.intervention_sessions
FOR EACH ROW
EXECUTE FUNCTION public.log_intervention_session_notes_change();

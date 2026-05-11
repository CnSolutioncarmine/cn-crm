-- ============================================================
-- TABELLA 1: Feedback in-app dei tecnici
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tecnico_app_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  category text NOT NULL CHECK (category IN ('bug','idea','frustration','praise')),
  message text NOT NULL,
  screenshot_url text,
  app_route text,
  user_agent text,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tecnico_app_feedback_employee
  ON public.tecnico_app_feedback(employee_id);
CREATE INDEX IF NOT EXISTS idx_tecnico_app_feedback_resolved
  ON public.tecnico_app_feedback(resolved, created_at DESC);

ALTER TABLE public.tecnico_app_feedback ENABLE ROW LEVEL SECURITY;

-- Tecnico: insert dei propri feedback
CREATE POLICY "Tech can insert own feedback"
  ON public.tecnico_app_feedback
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Tecnico vede i propri / admin / RT vedono tutto
CREATE POLICY "Tech can view own, admin/RT view all"
  ON public.tecnico_app_feedback
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'responsabile_tecnico'::public.app_role)
  );

-- Solo admin/RT possono aggiornare (risoluzione, note)
CREATE POLICY "Admin/RT can update feedback"
  ON public.tecnico_app_feedback
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'responsabile_tecnico'::public.app_role)
  );

-- Solo admin può cancellare
CREATE POLICY "Admin can delete feedback"
  ON public.tecnico_app_feedback
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Trigger updated_at (riusa la funzione comune)
DROP TRIGGER IF EXISTS update_tecnico_app_feedback_updated_at ON public.tecnico_app_feedback;
CREATE TRIGGER update_tecnico_app_feedback_updated_at
  BEFORE UPDATE ON public.tecnico_app_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- TABELLA 2: Cache giornaliera Morning Briefing
-- ============================================================
CREATE TABLE IF NOT EXISTS public.tecnico_morning_briefing_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  briefing_date date NOT NULL,
  payload jsonb NOT NULL,
  acknowledged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tecnico_morning_briefing_unique UNIQUE (employee_id, briefing_date)
);

CREATE INDEX IF NOT EXISTS idx_morning_briefing_employee_date
  ON public.tecnico_morning_briefing_cache(employee_id, briefing_date DESC);

ALTER TABLE public.tecnico_morning_briefing_cache ENABLE ROW LEVEL SECURITY;

-- Ogni dipendente accede solo al proprio briefing
CREATE POLICY "Employee owns briefing cache - select"
  ON public.tecnico_morning_briefing_cache
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'responsabile_tecnico'::public.app_role)
  );

CREATE POLICY "Employee owns briefing cache - insert"
  ON public.tecnico_morning_briefing_cache
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Employee owns briefing cache - update"
  ON public.tecnico_morning_briefing_cache
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Employee owns briefing cache - delete"
  ON public.tecnico_morning_briefing_cache
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
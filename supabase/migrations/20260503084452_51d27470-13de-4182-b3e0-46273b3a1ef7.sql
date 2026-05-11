
-- Paper Intervention Recovery: schema + RLS
ALTER TABLE public.intervention_sessions
  ADD COLUMN IF NOT EXISTS closed_offline boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS paper_report_photos jsonb,
  ADD COLUMN IF NOT EXISTS closed_offline_at timestamptz,
  ADD COLUMN IF NOT EXISTS closed_offline_by uuid REFERENCES public.employees(id);

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS closed_offline boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_tickets_closed_offline ON public.tickets(closed_offline) WHERE closed_offline = true;
CREATE INDEX IF NOT EXISTS idx_sessions_closed_offline ON public.intervention_sessions(closed_offline) WHERE closed_offline = true;

-- Allow company technicians (not just owner) to insert/update intervention sessions for paper recovery
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='intervention_sessions' AND policyname='Employees can create their own intervention sessions') THEN
    DROP POLICY "Employees can create their own intervention sessions" ON public.intervention_sessions;
  END IF;
END $$;

CREATE POLICY "Company employees can create intervention sessions"
ON public.intervention_sessions
FOR INSERT
WITH CHECK (
  company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
);

-- Allow same-company UPDATE (in addition to existing owner policies). Keep it idempotent.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='intervention_sessions' AND policyname='Company employees can update intervention sessions') THEN
    CREATE POLICY "Company employees can update intervention sessions"
    ON public.intervention_sessions
    FOR UPDATE
    USING (
      company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    );
  END IF;
END $$;

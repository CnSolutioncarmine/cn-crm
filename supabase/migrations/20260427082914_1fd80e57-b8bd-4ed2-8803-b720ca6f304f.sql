-- Storico posizioni tecnici (append-only)
CREATE TABLE IF NOT EXISTS public.technician_location_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  accuracy DECIMAL(10, 2),
  speed DECIMAL(10, 2),
  heading DECIMAL(5, 2),
  battery_level DECIMAL(5, 2),
  is_charging BOOLEAN,
  recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loc_history_employee_recorded
  ON public.technician_location_history(employee_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_loc_history_company_recorded
  ON public.technician_location_history(company_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_loc_history_ticket
  ON public.technician_location_history(ticket_id);

ALTER TABLE public.technician_location_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Technicians insert own history" ON public.technician_location_history;
CREATE POLICY "Technicians insert own history"
ON public.technician_location_history FOR INSERT
TO authenticated
WITH CHECK (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Technicians read own history" ON public.technician_location_history;
CREATE POLICY "Technicians read own history"
ON public.technician_location_history FOR SELECT
TO authenticated
USING (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Managers read company history" ON public.technician_location_history;
CREATE POLICY "Managers read company history"
ON public.technician_location_history FOR SELECT
TO authenticated
USING (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_tecnico')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
);

-- Stretta privacy: solo gestionali vedono le posizioni live di tutti
DROP POLICY IF EXISTS "Company members can view technician locations" ON public.technician_locations;
DROP POLICY IF EXISTS "Managers view all team locations" ON public.technician_locations;
CREATE POLICY "Managers view all team locations"
ON public.technician_locations FOR SELECT
TO authenticated
USING (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_tecnico')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
);

-- Colonne stato live
ALTER TABLE public.technician_locations
  ADD COLUMN IF NOT EXISTS battery_level DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS is_charging BOOLEAN,
  ADD COLUMN IF NOT EXISTS active_ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_route TEXT,
  ADD COLUMN IF NOT EXISTS app_state TEXT;

-- Realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'technician_locations'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.technician_locations';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tecnico_app_events'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.tecnico_app_events';
  END IF;
END $$;

ALTER TABLE public.technician_locations REPLICA IDENTITY FULL;
ALTER TABLE public.tecnico_app_events REPLICA IDENTITY FULL;

-- Pulizia automatica storico oltre 90 giorni
CREATE OR REPLACE FUNCTION public.cleanup_old_technician_locations()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.technician_location_history
  WHERE recorded_at < now() - INTERVAL '90 days';
$$;
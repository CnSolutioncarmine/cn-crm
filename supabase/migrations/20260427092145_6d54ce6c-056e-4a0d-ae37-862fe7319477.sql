-- Fix RLS su technician_locations: la policy ALL non aveva WITH CHECK,
-- quindi le INSERT/UPSERT dei tecnici venivano bloccate silenziosamente.
DROP POLICY IF EXISTS "Technicians can update their own location" ON public.technician_locations;

CREATE POLICY "Technicians insert own location"
ON public.technician_locations
FOR INSERT
TO authenticated
WITH CHECK (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
);

CREATE POLICY "Technicians update own location"
ON public.technician_locations
FOR UPDATE
TO authenticated
USING (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
)
WITH CHECK (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
);

CREATE POLICY "Technicians read own location"
ON public.technician_locations
FOR SELECT
TO authenticated
USING (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
);

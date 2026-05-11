-- Add is_technician flag to employees
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS is_technician boolean NOT NULL DEFAULT false;

-- Backfill: any existing employee with company_role='tecnico' is a technician
UPDATE public.employees
SET is_technician = true
WHERE company_role = 'tecnico' AND is_technician = false;

-- Index to speed up technician selectors
CREATE INDEX IF NOT EXISTS idx_employees_is_technician
  ON public.employees (is_technician)
  WHERE is_technician = true;

COMMENT ON COLUMN public.employees.is_technician IS
  'When true, this employee can access the Technician app, be assigned to tickets/interventions, and see customer support chats. Independent from company_role.';
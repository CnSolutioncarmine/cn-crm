-- 1. Table
CREATE TABLE IF NOT EXISTS public.ticket_auto_assignment_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ticket_type ticket_type NOT NULL,
  assignee_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  fallback_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, ticket_type)
);

CREATE INDEX IF NOT EXISTS idx_taar_company_type ON public.ticket_auto_assignment_rules (company_id, ticket_type) WHERE is_active;

-- 2. RLS
ALTER TABLE public.ticket_auto_assignment_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members view auto-assign rules"
ON public.ticket_auto_assignment_rules FOR SELECT
TO authenticated
USING (user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins manage auto-assign rules"
ON public.ticket_auto_assignment_rules FOR ALL
TO authenticated
USING (is_company_admin(auth.uid(), company_id))
WITH CHECK (is_company_admin(auth.uid(), company_id));

-- 3. updated_at trigger
CREATE TRIGGER trg_taar_updated_at
BEFORE UPDATE ON public.ticket_auto_assignment_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Auto-assign function (BEFORE INSERT on tickets)
CREATE OR REPLACE FUNCTION public.auto_assign_ticket_by_type()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_emp_id uuid;
  v_user_id uuid;
BEGIN
  -- Skip if already assigned or no type/company
  IF NEW.assigned_to IS NOT NULL OR NEW.ticket_type IS NULL OR NEW.company_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Lookup active rule
  SELECT COALESCE(r.assignee_employee_id, r.fallback_employee_id)
  INTO v_emp_id
  FROM public.ticket_auto_assignment_rules r
  WHERE r.company_id = NEW.company_id
    AND r.ticket_type = NEW.ticket_type
    AND r.is_active = true
  LIMIT 1;

  IF v_emp_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Get user_id from employee for tickets.assigned_to
  SELECT user_id INTO v_user_id FROM public.employees WHERE id = v_emp_id;
  IF v_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.assigned_to := v_user_id;
  NEW.assigned_at := now();
  -- Promote status only if currently 'aperto'
  IF NEW.status = 'aperto'::ticket_status THEN
    NEW.status := 'assegnato'::ticket_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_assign_ticket_by_type ON public.tickets;
CREATE TRIGGER trg_auto_assign_ticket_by_type
BEFORE INSERT ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.auto_assign_ticket_by_type();

-- 5. After insert, also create a primary row in ticket_assignments
CREATE OR REPLACE FUNCTION public.auto_assign_ticket_assignments_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_emp_id uuid;
BEGIN
  IF NEW.assigned_to IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT id INTO v_emp_id FROM public.employees WHERE user_id = NEW.assigned_to AND company_id = NEW.company_id LIMIT 1;
  IF v_emp_id IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.ticket_assignments (ticket_id, employee_id, role)
  VALUES (NEW.id, v_emp_id, 'primary')
  ON CONFLICT (ticket_id, employee_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_assign_ticket_assignments_row ON public.tickets;
CREATE TRIGGER trg_auto_assign_ticket_assignments_row
AFTER INSERT ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.auto_assign_ticket_assignments_row();
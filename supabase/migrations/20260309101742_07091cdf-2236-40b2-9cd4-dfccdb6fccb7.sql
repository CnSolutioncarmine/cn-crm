
-- =============================================
-- DPI Types (catalog of PPE categories)
-- =============================================
CREATE TABLE public.dpi_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'altro' CHECK (category IN ('testa','mani','piedi','corpo','occhi','udito','vie_respiratorie','altro')),
  requires_expiry BOOLEAN NOT NULL DEFAULT false,
  validity_months INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- DPI Assignments (deliveries to employees)
-- =============================================
CREATE TABLE public.dpi_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  dpi_type_id UUID REFERENCES public.dpi_types(id) ON DELETE CASCADE NOT NULL,
  delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE,
  size TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'consegnato' CHECK (status IN ('consegnato','in_scadenza','scaduto','sostituito')),
  delivered_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- DPI Requests (employee requests)
-- =============================================
CREATE TABLE public.dpi_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  dpi_type_id UUID REFERENCES public.dpi_types(id) ON DELETE SET NULL,
  request_type TEXT NOT NULL DEFAULT 'nuovo' CHECK (request_type IN ('nuovo','sostituzione')),
  description TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'in_attesa' CHECK (status IN ('in_attesa','approvata','rifiutata')),
  handled_by UUID,
  handled_at TIMESTAMPTZ,
  handler_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================
-- RLS
-- =============================================
ALTER TABLE public.dpi_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dpi_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dpi_requests ENABLE ROW LEVEL SECURITY;

-- dpi_types: company members can read, HR/admin can write
CREATE POLICY "Company members can view dpi_types"
  ON public.dpi_types FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "HR/Admin can insert dpi_types"
  ON public.dpi_types FOR INSERT TO authenticated
  WITH CHECK (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "HR/Admin can update dpi_types"
  ON public.dpi_types FOR UPDATE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "HR/Admin can delete dpi_types"
  ON public.dpi_types FOR DELETE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

-- dpi_assignments: employees see own, HR/admin see all in company
CREATE POLICY "Employees can view own dpi_assignments"
  ON public.dpi_assignments FOR SELECT TO authenticated
  USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR public.is_hr_or_admin(auth.uid())
  );

CREATE POLICY "HR/Admin can insert dpi_assignments"
  ON public.dpi_assignments FOR INSERT TO authenticated
  WITH CHECK (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "HR/Admin can update dpi_assignments"
  ON public.dpi_assignments FOR UPDATE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "HR/Admin can delete dpi_assignments"
  ON public.dpi_assignments FOR DELETE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

-- dpi_requests: employees see own, HR/admin see all in company
CREATE POLICY "Employees can view own dpi_requests"
  ON public.dpi_requests FOR SELECT TO authenticated
  USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    OR public.is_hr_or_admin(auth.uid())
  );

CREATE POLICY "Employees can insert own dpi_requests"
  ON public.dpi_requests FOR INSERT TO authenticated
  WITH CHECK (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    AND public.user_belongs_to_company(auth.uid(), company_id)
  );

CREATE POLICY "HR/Admin can update dpi_requests"
  ON public.dpi_requests FOR UPDATE TO authenticated
  USING (public.is_hr_or_admin(auth.uid()) AND public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Employees can update own pending dpi_requests"
  ON public.dpi_requests FOR UPDATE TO authenticated
  USING (
    employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
    AND status = 'in_attesa'
  );

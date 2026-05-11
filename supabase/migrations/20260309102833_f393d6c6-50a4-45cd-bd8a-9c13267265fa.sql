
-- Create payslip_disputes table
CREATE TABLE public.payslip_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payslip_id UUID NOT NULL REFERENCES public.payslips(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id),
  company_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'chiarimento',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'aperta',
  hr_response TEXT,
  responded_by UUID REFERENCES public.employees(id),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payslip_disputes ENABLE ROW LEVEL SECURITY;

-- Employee can view own disputes
CREATE POLICY "Employees can view own disputes"
  ON public.payslip_disputes FOR SELECT
  TO authenticated
  USING (
    employee_id = (SELECT id FROM public.employees WHERE user_id = auth.uid() LIMIT 1)
  );

-- Employee can insert own disputes
CREATE POLICY "Employees can create own disputes"
  ON public.payslip_disputes FOR INSERT
  TO authenticated
  WITH CHECK (
    employee_id = (SELECT id FROM public.employees WHERE user_id = auth.uid() LIMIT 1)
  );

-- HR/Admin can view all disputes in company
CREATE POLICY "HR can view all company disputes"
  ON public.payslip_disputes FOR SELECT
  TO authenticated
  USING (
    public.is_hr_or_admin(auth.uid()) 
    AND company_id = public.get_employee_company_id(auth.uid())
  );

-- HR/Admin can update disputes (respond)
CREATE POLICY "HR can update company disputes"
  ON public.payslip_disputes FOR UPDATE
  TO authenticated
  USING (
    public.is_hr_or_admin(auth.uid()) 
    AND company_id = public.get_employee_company_id(auth.uid())
  )
  WITH CHECK (
    public.is_hr_or_admin(auth.uid()) 
    AND company_id = public.get_employee_company_id(auth.uid())
  );

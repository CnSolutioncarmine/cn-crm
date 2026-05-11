-- Create payslips table for storing employee payslips
CREATE TABLE public.payslips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  period_month INTEGER NOT NULL CHECK (period_month >= 1 AND period_month <= 12),
  period_year INTEGER NOT NULL CHECK (period_year >= 2000),
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  gross_amount DECIMAL(10,2),
  net_amount DECIMAL(10,2),
  notes TEXT,
  uploaded_by UUID REFERENCES public.employees(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (employee_id, period_month, period_year)
);

-- Enable RLS
ALTER TABLE public.payslips ENABLE ROW LEVEL SECURITY;

-- Employees can view their own payslips
CREATE POLICY "Employees can view own payslips"
ON public.payslips
FOR SELECT
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- HR/Admin can view all payslips
CREATE POLICY "HR can view all payslips"
ON public.payslips
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr')
);

-- HR/Admin can insert payslips
CREATE POLICY "HR can insert payslips"
ON public.payslips
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr')
);

-- HR/Admin can update payslips
CREATE POLICY "HR can update payslips"
ON public.payslips
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr')
);

-- HR/Admin can delete payslips
CREATE POLICY "HR can delete payslips"
ON public.payslips
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr')
);

-- Add trigger for updated_at
CREATE TRIGGER update_payslips_updated_at
BEFORE UPDATE ON public.payslips
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for payslips
INSERT INTO storage.buckets (id, name, public) 
VALUES ('payslips', 'payslips', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for payslips bucket
CREATE POLICY "Employees can view own payslips files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'payslips' 
  AND (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.employees WHERE user_id = auth.uid()
  )
);

CREATE POLICY "HR can manage payslips files"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'payslips' 
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr'))
)
WITH CHECK (
  bucket_id = 'payslips' 
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr'))
);
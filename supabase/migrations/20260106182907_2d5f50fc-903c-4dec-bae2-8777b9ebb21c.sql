-- Enum per tipologia rapporto lavorativo
CREATE TYPE public.employment_type AS ENUM ('dipendente', 'collaboratore', 'tecnico_esterno');

-- Enum per ruolo aziendale
CREATE TYPE public.company_role AS ENUM ('ufficio', 'commerciale', 'tecnico', 'direzione');

-- Enum per stato dipendente
CREATE TYPE public.employee_status AS ENUM ('attivo', 'sospeso', 'cessato');

-- Tabella anagrafica dipendenti
CREATE TABLE public.employees (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- Dati anagrafici
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  fiscal_code TEXT,
  birth_date DATE,
  birth_place TEXT,
  address TEXT,
  city TEXT,
  postal_code TEXT,
  province TEXT,
  phone TEXT,
  mobile TEXT,
  personal_email TEXT,
  work_email TEXT,
  
  -- Dati lavorativi
  employment_type public.employment_type NOT NULL DEFAULT 'dipendente',
  company_role public.company_role NOT NULL DEFAULT 'ufficio',
  department TEXT,
  job_title TEXT,
  manager_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  hire_date DATE,
  end_date DATE,
  status public.employee_status NOT NULL DEFAULT 'attivo',
  
  -- Metadati
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella documenti dipendenti
CREATE TABLE public.employee_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  document_type TEXT NOT NULL, -- 'contratto', 'documento_identita', 'certificazione', 'corso'
  document_name TEXT NOT NULL,
  file_url TEXT,
  expiry_date DATE,
  notes TEXT,
  
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Abilita RLS
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;

-- Funzione per verificare se utente è HR/Admin
CREATE OR REPLACE FUNCTION public.is_hr_or_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin')
  )
$$;

-- Funzione per verificare se utente è manager di un dipendente
CREATE OR REPLACE FUNCTION public.is_manager_of(_user_id UUID, _employee_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employees e
    JOIN public.employees managed ON managed.manager_id = e.id
    WHERE e.user_id = _user_id
      AND managed.id = _employee_id
  )
$$;

-- Policy: Admin/HR possono vedere tutti i dipendenti
CREATE POLICY "HR/Admin can view all employees"
ON public.employees
FOR SELECT
TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy: Dipendenti possono vedere i propri dati
CREATE POLICY "Employees can view own data"
ON public.employees
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Policy: Manager possono vedere i propri subordinati
CREATE POLICY "Managers can view subordinates"
ON public.employees
FOR SELECT
TO authenticated
USING (public.is_manager_of(auth.uid(), id));

-- Policy: Solo HR/Admin possono inserire dipendenti
CREATE POLICY "HR/Admin can insert employees"
ON public.employees
FOR INSERT
TO authenticated
WITH CHECK (public.is_hr_or_admin(auth.uid()));

-- Policy: HR/Admin possono aggiornare tutti i dipendenti
CREATE POLICY "HR/Admin can update employees"
ON public.employees
FOR UPDATE
TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy: Dipendenti possono aggiornare alcuni propri dati
CREATE POLICY "Employees can update own basic data"
ON public.employees
FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- Policy: Solo HR/Admin possono eliminare dipendenti
CREATE POLICY "HR/Admin can delete employees"
ON public.employees
FOR DELETE
TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy documenti: Admin/HR vedono tutto
CREATE POLICY "HR/Admin can view all documents"
ON public.employee_documents
FOR SELECT
TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy documenti: Dipendenti vedono i propri documenti
CREATE POLICY "Employees can view own documents"
ON public.employee_documents
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.employees
    WHERE id = employee_id AND user_id = auth.uid()
  )
);

-- Policy documenti: Solo HR/Admin possono gestire documenti
CREATE POLICY "HR/Admin can manage documents"
ON public.employee_documents
FOR ALL
TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_employees_updated_at
BEFORE UPDATE ON public.employees
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_employee_documents_updated_at
BEFORE UPDATE ON public.employee_documents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Indici per performance
CREATE INDEX idx_employees_user_id ON public.employees(user_id);
CREATE INDEX idx_employees_manager_id ON public.employees(manager_id);
CREATE INDEX idx_employees_status ON public.employees(status);
CREATE INDEX idx_employees_department ON public.employees(department);
CREATE INDEX idx_employee_documents_employee_id ON public.employee_documents(employee_id);
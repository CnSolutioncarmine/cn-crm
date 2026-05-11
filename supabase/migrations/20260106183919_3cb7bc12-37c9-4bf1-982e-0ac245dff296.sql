-- Enum per tipo spesa
CREATE TYPE public.expense_type AS ENUM ('carburante', 'autostrada', 'vitto', 'alloggio', 'trasporto', 'altro');

-- Enum per stato nota spesa
CREATE TYPE public.expense_status AS ENUM ('bozza', 'inviata', 'approvata', 'rifiutata', 'rimborsata');

-- Tabella note spese
CREATE TABLE public.expense_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  
  status public.expense_status NOT NULL DEFAULT 'bozza',
  total_amount NUMERIC NOT NULL DEFAULT 0,
  
  approved_by UUID REFERENCES public.employees(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  reimbursed_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  
  -- Collegamento opzionale
  client_id UUID REFERENCES public.clients(id),
  notes TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella voci singole spesa
CREATE TABLE public.expense_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  expense_report_id UUID NOT NULL REFERENCES public.expense_reports(id) ON DELETE CASCADE,
  
  expense_type public.expense_type NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL,
  expense_date DATE NOT NULL,
  
  receipt_url TEXT, -- URL allegato scontrino
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Abilita RLS
ALTER TABLE public.expense_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;

-- Policy expense_reports: Admin vede tutto
CREATE POLICY "HR/Admin can view all expense reports"
ON public.expense_reports FOR SELECT TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy expense_reports: Dipendenti vedono le proprie note
CREATE POLICY "Employees can view own expense reports"
ON public.expense_reports FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy expense_reports: Dipendenti possono creare proprie note
CREATE POLICY "Employees can insert own expense reports"
ON public.expense_reports FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy expense_reports: Dipendenti possono modificare proprie bozze
CREATE POLICY "Employees can update own draft reports"
ON public.expense_reports FOR UPDATE TO authenticated
USING (
  status = 'bozza' AND
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy expense_reports: Admin può gestire tutto
CREATE POLICY "HR/Admin can manage expense reports"
ON public.expense_reports FOR ALL TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy expense_items: Admin vede tutto
CREATE POLICY "HR/Admin can view all expense items"
ON public.expense_items FOR SELECT TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy expense_items: Dipendenti vedono le proprie voci
CREATE POLICY "Employees can view own expense items"
ON public.expense_items FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.expense_reports er
    JOIN public.employees e ON e.id = er.employee_id
    WHERE er.id = expense_report_id AND e.user_id = auth.uid()
  )
);

-- Policy expense_items: Dipendenti possono gestire voci delle proprie bozze
CREATE POLICY "Employees can manage items in draft reports"
ON public.expense_items FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.expense_reports er
    JOIN public.employees e ON e.id = er.employee_id
    WHERE er.id = expense_report_id 
      AND e.user_id = auth.uid()
      AND er.status = 'bozza'
  )
);

-- Policy expense_items: Admin può gestire tutto
CREATE POLICY "HR/Admin can manage expense items"
ON public.expense_items FOR ALL TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_expense_reports_updated_at
BEFORE UPDATE ON public.expense_reports
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per aggiornare totale nota spese
CREATE OR REPLACE FUNCTION public.update_expense_report_total()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.expense_reports
  SET total_amount = (
    SELECT COALESCE(SUM(amount), 0)
    FROM public.expense_items
    WHERE expense_report_id = COALESCE(NEW.expense_report_id, OLD.expense_report_id)
  )
  WHERE id = COALESCE(NEW.expense_report_id, OLD.expense_report_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Trigger per aggiornare totale
CREATE TRIGGER update_expense_total_on_item_change
AFTER INSERT OR UPDATE OR DELETE ON public.expense_items
FOR EACH ROW EXECUTE FUNCTION public.update_expense_report_total();

-- Indici per performance
CREATE INDEX idx_expense_reports_employee ON public.expense_reports(employee_id);
CREATE INDEX idx_expense_reports_status ON public.expense_reports(status);
CREATE INDEX idx_expense_items_report ON public.expense_items(expense_report_id);
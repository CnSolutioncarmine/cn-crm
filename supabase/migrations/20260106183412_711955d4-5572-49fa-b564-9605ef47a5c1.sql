-- Enum per tipo richiesta assenza
CREATE TYPE public.leave_type AS ENUM ('ferie', 'permesso', 'malattia', 'altro');

-- Enum per stato richiesta
CREATE TYPE public.leave_status AS ENUM ('in_attesa', 'approvata', 'rifiutata', 'annullata');

-- Enum per tipo timbratura
CREATE TYPE public.clock_type AS ENUM ('entrata', 'uscita', 'pausa_inizio', 'pausa_fine');

-- Tabella richieste ferie/permessi/assenze
CREATE TABLE public.leave_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  leave_type public.leave_type NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  hours NUMERIC, -- Per permessi orari
  reason TEXT,
  
  status public.leave_status NOT NULL DEFAULT 'in_attesa',
  approved_by UUID REFERENCES public.employees(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella timbrature
CREATE TABLE public.time_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  
  clock_type public.clock_type NOT NULL,
  clock_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Geolocalizzazione
  latitude NUMERIC,
  longitude NUMERIC,
  location_address TEXT,
  
  -- Metadati dispositivo
  device_info TEXT,
  ip_address TEXT,
  
  -- Collegamento opzionale a cliente/intervento
  client_id UUID REFERENCES public.clients(id),
  notes TEXT,
  
  -- Flag modifica manuale
  is_manual BOOLEAN DEFAULT false,
  modified_by UUID REFERENCES public.employees(id),
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabella riepilogo giornaliero ore
CREATE TABLE public.daily_work_summary (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  
  total_hours NUMERIC DEFAULT 0,
  regular_hours NUMERIC DEFAULT 0,
  overtime_hours NUMERIC DEFAULT 0,
  break_minutes INTEGER DEFAULT 0,
  
  first_entry TIMESTAMP WITH TIME ZONE,
  last_exit TIMESTAMP WITH TIME ZONE,
  
  status TEXT DEFAULT 'presente', -- presente, assente, ferie, malattia, permesso
  notes TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(employee_id, work_date)
);

-- Abilita RLS
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_work_summary ENABLE ROW LEVEL SECURITY;

-- Policy leave_requests: Admin vede tutto
CREATE POLICY "HR/Admin can view all leave requests"
ON public.leave_requests FOR SELECT TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy leave_requests: Dipendenti vedono le proprie richieste
CREATE POLICY "Employees can view own leave requests"
ON public.leave_requests FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy leave_requests: Manager vedono richieste subordinati
CREATE POLICY "Managers can view subordinate leave requests"
ON public.leave_requests FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    JOIN public.employees sub ON sub.manager_id = e.id
    WHERE e.user_id = auth.uid() AND sub.id = employee_id
  )
);

-- Policy leave_requests: Dipendenti possono inserire proprie richieste
CREATE POLICY "Employees can insert own leave requests"
ON public.leave_requests FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy leave_requests: Admin/Manager possono aggiornare (approvare/rifiutare)
CREATE POLICY "HR/Admin can update leave requests"
ON public.leave_requests FOR UPDATE TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

CREATE POLICY "Managers can update subordinate leave requests"
ON public.leave_requests FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    JOIN public.employees sub ON sub.manager_id = e.id
    WHERE e.user_id = auth.uid() AND sub.id = employee_id
  )
);

-- Policy leave_requests: Dipendenti possono annullare proprie richieste in attesa
CREATE POLICY "Employees can update own pending requests"
ON public.leave_requests FOR UPDATE TO authenticated
USING (
  status = 'in_attesa' AND
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy leave_requests: Solo Admin può eliminare
CREATE POLICY "HR/Admin can delete leave requests"
ON public.leave_requests FOR DELETE TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy time_entries: Admin vede tutto
CREATE POLICY "HR/Admin can view all time entries"
ON public.time_entries FOR SELECT TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy time_entries: Dipendenti vedono le proprie timbrature
CREATE POLICY "Employees can view own time entries"
ON public.time_entries FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy time_entries: Dipendenti possono inserire proprie timbrature
CREATE POLICY "Employees can insert own time entries"
ON public.time_entries FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy time_entries: Solo Admin può modificare
CREATE POLICY "HR/Admin can update time entries"
ON public.time_entries FOR UPDATE TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

CREATE POLICY "HR/Admin can delete time entries"
ON public.time_entries FOR DELETE TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy daily_work_summary: Admin vede tutto
CREATE POLICY "HR/Admin can view all summaries"
ON public.daily_work_summary FOR SELECT TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Policy daily_work_summary: Dipendenti vedono i propri riepiloghi
CREATE POLICY "Employees can view own summaries"
ON public.daily_work_summary FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.employees WHERE id = employee_id AND user_id = auth.uid())
);

-- Policy daily_work_summary: Sistema può gestire
CREATE POLICY "System can manage summaries"
ON public.daily_work_summary FOR ALL TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_leave_requests_updated_at
BEFORE UPDATE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_daily_work_summary_updated_at
BEFORE UPDATE ON public.daily_work_summary
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indici per performance
CREATE INDEX idx_leave_requests_employee ON public.leave_requests(employee_id);
CREATE INDEX idx_leave_requests_status ON public.leave_requests(status);
CREATE INDEX idx_leave_requests_dates ON public.leave_requests(start_date, end_date);
CREATE INDEX idx_time_entries_employee ON public.time_entries(employee_id);
CREATE INDEX idx_time_entries_clock_time ON public.time_entries(clock_time);
CREATE INDEX idx_daily_summary_employee_date ON public.daily_work_summary(employee_id, work_date);
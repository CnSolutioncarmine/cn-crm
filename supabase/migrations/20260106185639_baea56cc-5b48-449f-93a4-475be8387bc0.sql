-- Tabella impostazioni orari di lavoro
CREATE TABLE public.work_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  name TEXT NOT NULL, -- es: "Orario Standard", "Part-time", "Turno Mattina"
  is_default BOOLEAN DEFAULT false,
  
  -- Orari per giorno (formato HH:MM)
  monday_start TIME,
  monday_end TIME,
  monday_break_start TIME,
  monday_break_end TIME,
  monday_enabled BOOLEAN DEFAULT true,
  
  tuesday_start TIME,
  tuesday_end TIME,
  tuesday_break_start TIME,
  tuesday_break_end TIME,
  tuesday_enabled BOOLEAN DEFAULT true,
  
  wednesday_start TIME,
  wednesday_end TIME,
  wednesday_break_start TIME,
  wednesday_break_end TIME,
  wednesday_enabled BOOLEAN DEFAULT true,
  
  thursday_start TIME,
  thursday_end TIME,
  thursday_break_start TIME,
  thursday_break_end TIME,
  thursday_enabled BOOLEAN DEFAULT true,
  
  friday_start TIME,
  friday_end TIME,
  friday_break_start TIME,
  friday_break_end TIME,
  friday_enabled BOOLEAN DEFAULT true,
  
  saturday_start TIME,
  saturday_end TIME,
  saturday_break_start TIME,
  saturday_break_end TIME,
  saturday_enabled BOOLEAN DEFAULT false,
  
  sunday_start TIME,
  sunday_end TIME,
  sunday_break_start TIME,
  sunday_break_end TIME,
  sunday_enabled BOOLEAN DEFAULT false,
  
  -- Ore settimanali previste
  weekly_hours NUMERIC DEFAULT 40,
  
  -- Straordinari
  overtime_threshold_daily NUMERIC DEFAULT 8, -- Dopo quante ore scatta lo straordinario
  overtime_threshold_weekly NUMERIC DEFAULT 40,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Collega orario al dipendente
ALTER TABLE public.employees ADD COLUMN work_schedule_id UUID REFERENCES public.work_schedules(id);

-- Abilita RLS
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;

-- Policy: Tutti i dipendenti autenticati possono vedere gli orari
CREATE POLICY "Authenticated users can view schedules"
ON public.work_schedules FOR SELECT TO authenticated
USING (true);

-- Policy: Solo admin può gestire gli orari
CREATE POLICY "Admin can manage schedules"
ON public.work_schedules FOR ALL TO authenticated
USING (public.is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_work_schedules_updated_at
BEFORE UPDATE ON public.work_schedules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Inserisci orario di default
INSERT INTO public.work_schedules (
  name, is_default, weekly_hours,
  monday_start, monday_end, monday_break_start, monday_break_end,
  tuesday_start, tuesday_end, tuesday_break_start, tuesday_break_end,
  wednesday_start, wednesday_end, wednesday_break_start, wednesday_break_end,
  thursday_start, thursday_end, thursday_break_start, thursday_break_end,
  friday_start, friday_end, friday_break_start, friday_break_end
) VALUES (
  'Orario Standard', true, 40,
  '09:00', '18:00', '13:00', '14:00',
  '09:00', '18:00', '13:00', '14:00',
  '09:00', '18:00', '13:00', '14:00',
  '09:00', '18:00', '13:00', '14:00',
  '09:00', '18:00', '13:00', '14:00'
);
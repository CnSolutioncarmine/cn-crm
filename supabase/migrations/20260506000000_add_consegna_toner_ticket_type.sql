-- Aggiunge 'consegna_toner' all'enum ticket_type per supportare il flow rapido
-- di consegna (note tecnico con soglia ridotta a 30 caratteri lato UI).
ALTER TYPE public.ticket_type ADD VALUE IF NOT EXISTS 'consegna_toner';

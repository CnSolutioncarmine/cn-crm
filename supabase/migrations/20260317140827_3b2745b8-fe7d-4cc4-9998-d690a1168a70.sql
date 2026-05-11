
-- Add agent_id, documenti_necessari, canone_cumulativo to rental_quotes
ALTER TABLE public.rental_quotes 
  ADD COLUMN agent_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN documenti_necessari TEXT,
  ADD COLUMN canone_cumulativo BOOLEAN DEFAULT true;

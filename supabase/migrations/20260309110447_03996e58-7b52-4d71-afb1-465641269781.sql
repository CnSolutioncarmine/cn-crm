ALTER TABLE public.rental_quotes
  ADD COLUMN IF NOT EXISTS sede_operativa_via TEXT,
  ADD COLUMN IF NOT EXISTS sede_operativa_nr TEXT,
  ADD COLUMN IF NOT EXISTS sede_operativa_cap TEXT,
  ADD COLUMN IF NOT EXISTS sede_operativa_citta TEXT,
  ADD COLUMN IF NOT EXISTS sede_operativa_prov TEXT,
  ADD COLUMN IF NOT EXISTS iban TEXT,
  ADD COLUMN IF NOT EXISTS note_installazione TEXT;
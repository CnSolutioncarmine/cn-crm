-- Add new fields for printer rental quotes
ALTER TABLE public.rental_quotes
ADD COLUMN IF NOT EXISTS soglia_assoluta_mono integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS soglia_assoluta_colore integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS periodicita_copie text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS periodicita_canone text DEFAULT 'mensile';

-- Add same fields to rental_quote_items for per-item configuration
ALTER TABLE public.rental_quote_items
ADD COLUMN IF NOT EXISTS soglia_assoluta_mono integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS soglia_assoluta_colore integer DEFAULT NULL,
ADD COLUMN IF NOT EXISTS periodicita_copie text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS periodicita_canone text DEFAULT 'mensile';

COMMENT ON COLUMN public.rental_quotes.soglia_assoluta_mono IS 'Soglia assoluta copie mono oltre la quale si applica il costo extra';
COMMENT ON COLUMN public.rental_quotes.soglia_assoluta_colore IS 'Soglia assoluta copie colore oltre la quale si applica il costo extra';
COMMENT ON COLUMN public.rental_quotes.periodicita_copie IS 'Periodicità conteggio copie incluse: mensile, trimestrale, semestrale, annuale, biennale, quinquennale';
COMMENT ON COLUMN public.rental_quotes.periodicita_canone IS 'Periodicità fatturazione canone: mensile, trimestrale, semestrale, annuale, biennale, quinquennale';
ALTER TABLE public.price_lists ADD COLUMN category TEXT DEFAULT 'cancelleria';

COMMENT ON COLUMN public.price_lists.category IS 'Categoria del listino: cancelleria, ricambi, noleggio, computer, antivirus, prodotti_digitali, switch, ecc.';

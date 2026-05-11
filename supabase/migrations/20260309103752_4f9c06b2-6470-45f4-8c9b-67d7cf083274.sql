
-- Add new columns to rental_quotes for global copy/surcharge management
ALTER TABLE public.rental_quotes
  ADD COLUMN IF NOT EXISTS contatore_unico BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS eccedenza_bw NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_colore NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_scansioni NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS conguaglio_copie_bw TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS conguaglio_copie_colore TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS conguaglio_eccedenze TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS soglia_bw INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS soglia_colore INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS omaggi TEXT;

-- Add new columns to rental_quote_items for per-item copy management and rental/sale toggle
ALTER TABLE public.rental_quote_items
  ADD COLUMN IF NOT EXISTS eccedenza_bw NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_colore NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_scansioni NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS conguaglio_copie_bw TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS conguaglio_copie_colore TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS conguaglio_eccedenze TEXT DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS soglia_bw INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS soglia_colore INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS omaggi TEXT,
  ADD COLUMN IF NOT EXISTS frequenza_fatturazione TEXT DEFAULT 'M',
  ADD COLUMN IF NOT EXISTS nr_rate INTEGER DEFAULT 36,
  ADD COLUMN IF NOT EXISTS tipo TEXT DEFAULT 'noleggio',
  ADD COLUMN IF NOT EXISTS list_price NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_percentage NUMERIC(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS final_price NUMERIC(12,2) DEFAULT 0;

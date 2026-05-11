ALTER TABLE public.sales_commissions 
ADD COLUMN IF NOT EXISTS tipo_soggetto TEXT,
ADD COLUMN IF NOT EXISTS partita_iva TEXT,
ADD COLUMN IF NOT EXISTS luogo_firma TEXT;
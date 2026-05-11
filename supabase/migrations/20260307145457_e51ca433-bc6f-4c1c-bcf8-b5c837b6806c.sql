
ALTER TABLE sales_commission_lines
  ADD COLUMN IF NOT EXISTS copie_bw_incluse integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS copie_colore_incluse integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_bw numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_colore numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eccedenza_scansioni numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS soglia_bw integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS soglia_colore integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS omaggi text;

ALTER TABLE sales_commissions
  ADD COLUMN IF NOT EXISTS contatore_unico boolean DEFAULT true;

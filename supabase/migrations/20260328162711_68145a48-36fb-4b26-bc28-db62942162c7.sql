ALTER TABLE public.sales_commission_lines 
  ADD COLUMN IF NOT EXISTS riscatto_finale BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS importo_riscatto NUMERIC DEFAULT 0;
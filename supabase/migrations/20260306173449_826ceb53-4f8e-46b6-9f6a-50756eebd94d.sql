ALTER TABLE public.sales_commissions 
  ADD COLUMN IF NOT EXISTS frequenza_conguaglio_eccedenze text DEFAULT 'mensile',
  ADD COLUMN IF NOT EXISTS frequenza_conguaglio_soglia text DEFAULT 'annuale';
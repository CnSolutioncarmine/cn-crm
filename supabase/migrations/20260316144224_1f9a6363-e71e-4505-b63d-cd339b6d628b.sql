ALTER TABLE public.sales_commissions ADD COLUMN IF NOT EXISTS validita_offerta date;
ALTER TABLE public.sales_commissions ADD COLUMN IF NOT EXISTS acconto numeric DEFAULT 0;
ALTER TABLE public.sales_commissions ADD COLUMN IF NOT EXISTS condizioni_consegna text;
ALTER TABLE public.sales_commissions ADD COLUMN IF NOT EXISTS riferimento_ordine text;
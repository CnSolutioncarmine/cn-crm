ALTER TABLE public.sales_commission_lines 
ADD COLUMN IF NOT EXISTS purchase_price numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS min_qty integer DEFAULT null,
ADD COLUMN IF NOT EXISTS multiple_qty integer DEFAULT null,
ADD COLUMN IF NOT EXISTS selling_unit text DEFAULT null;
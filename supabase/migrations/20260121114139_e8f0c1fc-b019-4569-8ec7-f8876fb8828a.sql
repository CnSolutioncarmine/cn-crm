-- Add new columns to model_parts for full part-list support
ALTER TABLE public.model_parts
ADD COLUMN IF NOT EXISTS ref_no TEXT,
ADD COLUMN IF NOT EXISTS specification TEXT,
ADD COLUMN IF NOT EXISTS manufacturer_code TEXT,
ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS sales_price NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS remark TEXT;
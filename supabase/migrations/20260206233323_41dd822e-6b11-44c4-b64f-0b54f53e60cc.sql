-- Add unique constraint for company_id + sku to enable upsert
ALTER TABLE public.products 
ADD CONSTRAINT products_company_id_sku_unique UNIQUE (company_id, sku);
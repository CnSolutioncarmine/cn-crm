-- 1. Add EAN column to products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ean TEXT;

-- 2. Create index on EAN for fast lookups
CREATE INDEX IF NOT EXISTS idx_products_ean ON public.products(ean) WHERE ean IS NOT NULL;

-- 3. Migrate existing EAN data from technical_specs JSON (only where JSON is valid)
UPDATE public.products 
SET ean = (technical_specs::jsonb->>'ean')
WHERE technical_specs IS NOT NULL 
  AND technical_specs LIKE '{%'  -- Only process valid JSON objects
  AND (technical_specs::jsonb->>'ean') IS NOT NULL 
  AND (technical_specs::jsonb->>'ean') != ''
  AND ean IS NULL;

-- 4. Create sale_price_history table
CREATE TABLE IF NOT EXISTS public.sale_price_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  customer_id UUID REFERENCES public.clients(id),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  product_code TEXT,
  sale_date DATE DEFAULT CURRENT_DATE,
  document_id UUID,
  document_type TEXT,
  quantity NUMERIC DEFAULT 1,
  unit_price NUMERIC NOT NULL,
  discount_percent NUMERIC DEFAULT 0,
  final_price NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 5. Enable RLS on sale_price_history
ALTER TABLE public.sale_price_history ENABLE ROW LEVEL SECURITY;

-- 6. Create RLS policies for sale_price_history
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can view sale price history for their company' AND tablename = 'sale_price_history') THEN
    CREATE POLICY "Users can view sale price history for their company" 
    ON public.sale_price_history 
    FOR SELECT 
    USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Users can insert sale price history for their company' AND tablename = 'sale_price_history') THEN
    CREATE POLICY "Users can insert sale price history for their company" 
    ON public.sale_price_history 
    FOR INSERT 
    WITH CHECK (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));
  END IF;
END $$;

-- 7. Create indexes for sale_price_history
CREATE INDEX IF NOT EXISTS idx_sale_price_history_product ON public.sale_price_history(product_id);
CREATE INDEX IF NOT EXISTS idx_sale_price_history_customer ON public.sale_price_history(customer_id);
CREATE INDEX IF NOT EXISTS idx_sale_price_history_company_date ON public.sale_price_history(company_id, sale_date DESC);

-- 8. Create function to get paginated products with count
CREATE OR REPLACE FUNCTION public.get_products_paginated(
  p_company_id UUID,
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 50,
  p_search TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_source TEXT DEFAULT NULL
)
RETURNS TABLE (
  products JSONB,
  total_count BIGINT
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offset INTEGER;
  v_products JSONB;
  v_count BIGINT;
BEGIN
  v_offset := (p_page - 1) * p_page_size;
  
  SELECT COUNT(*) INTO v_count
  FROM products p
  WHERE p.company_id = p_company_id
    AND (p_search IS NULL OR p_search = '' OR 
         p.name ILIKE '%' || p_search || '%' OR 
         p.sku ILIKE '%' || p_search || '%' OR
         p.brand ILIKE '%' || p_search || '%' OR
         p.ean ILIKE '%' || p_search || '%')
    AND (p_category IS NULL OR p_category = 'all' OR p.product_category = p_category)
    AND (p_source IS NULL OR p_source = 'all' OR 
         (p_source = 'manual' AND p.is_manual = true) OR
         (p_source = 'desktoo' AND p.is_manual = false));
  
  SELECT jsonb_agg(row_to_json(sub.*))
  INTO v_products
  FROM (
    SELECT *
    FROM products
    WHERE company_id = p_company_id
      AND (p_search IS NULL OR p_search = '' OR 
           name ILIKE '%' || p_search || '%' OR 
           sku ILIKE '%' || p_search || '%' OR
           brand ILIKE '%' || p_search || '%' OR
           ean ILIKE '%' || p_search || '%')
      AND (p_category IS NULL OR p_category = 'all' OR product_category = p_category)
      AND (p_source IS NULL OR p_source = 'all' OR 
           (p_source = 'manual' AND is_manual = true) OR
           (p_source = 'desktoo' AND is_manual = false))
    ORDER BY created_at DESC
    LIMIT p_page_size
    OFFSET v_offset
  ) sub;
  
  RETURN QUERY SELECT COALESCE(v_products, '[]'::jsonb), v_count;
END;
$$;
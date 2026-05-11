-- Drop and recreate the function with proper type casting for enum
DROP FUNCTION IF EXISTS public.get_products_paginated(uuid, integer, integer, text, text, text);

CREATE OR REPLACE FUNCTION public.get_products_paginated(
  p_company_id UUID,
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 50,
  p_search TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_source TEXT DEFAULT NULL
)
RETURNS TABLE(products JSONB, total_count BIGINT)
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
  
  -- Count total matching products with explicit cast for enum comparison
  SELECT COUNT(*) INTO v_count
  FROM products p
  WHERE p.company_id = p_company_id
    AND (p_search IS NULL OR p_search = '' OR 
         p.name ILIKE '%' || p_search || '%' OR 
         p.sku ILIKE '%' || p_search || '%' OR
         p.brand ILIKE '%' || p_search || '%' OR
         p.ean ILIKE '%' || p_search || '%')
    AND (p_category IS NULL OR p_category = 'all' OR p.product_category::text = p_category)
    AND (p_source IS NULL OR p_source = 'all' OR 
         (p_source = 'manual' AND p.is_manual = true) OR
         (p_source = 'desktoo' AND p.is_manual = false));
  
  -- Get paginated products with explicit cast for enum comparison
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
      AND (p_category IS NULL OR p_category = 'all' OR product_category::text = p_category)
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
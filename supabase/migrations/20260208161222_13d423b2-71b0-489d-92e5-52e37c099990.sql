-- Funzione per applicare markup listino predefinito a tutti i prodotti
CREATE OR REPLACE FUNCTION public.apply_default_markup_to_all_products(
  p_company_id UUID,
  p_markup_percent NUMERIC DEFAULT 30
)
RETURNS TABLE(updated_count INTEGER) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  UPDATE products 
  SET recommended_sale_price = ROUND((purchase_price * (1 + p_markup_percent / 100))::numeric, 2),
      updated_at = now()
  WHERE company_id = p_company_id
    AND purchase_price > 0;
  
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  
  RETURN QUERY SELECT v_updated;
END;
$$;

-- Funzione RPC per bulk update stock (molto più veloce di update singoli)
CREATE OR REPLACE FUNCTION public.bulk_update_stock(
  p_company_id UUID,
  p_updates JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  updated_count INTEGER := 0;
BEGIN
  -- p_updates è un array JSONB: [{"sku": "123", "qty": 10, "active": true}, ...]
  UPDATE products p
  SET 
    stock_quantity = (item->>'qty')::INTEGER,
    is_active = (item->>'active')::BOOLEAN,
    ftp_last_sync = NOW()
  FROM jsonb_array_elements(p_updates) AS item
  WHERE p.company_id = p_company_id
    AND p.sku = item->>'sku';
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

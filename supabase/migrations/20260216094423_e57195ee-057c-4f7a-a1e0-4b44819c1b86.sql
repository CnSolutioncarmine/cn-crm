-- Add supplier_profile and dedicated_transport columns to products
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS supplier_profile TEXT,
ADD COLUMN IF NOT EXISTS dedicated_transport BOOLEAN DEFAULT false;

-- Update the bulk_update_stock function to include new fields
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
  UPDATE products p
  SET 
    stock_quantity = COALESCE((item->>'qty')::INTEGER, p.stock_quantity),
    is_active = COALESCE((item->>'active')::BOOLEAN, p.is_active),
    product_status = COALESCE(item->>'product_status', p.product_status, 'stock'),
    next_arrival_date = CASE 
      WHEN item->>'next_arrival_date' IS NOT NULL AND item->>'next_arrival_date' != '' 
      THEN (item->>'next_arrival_date')::DATE 
      ELSE p.next_arrival_date 
    END,
    supplier_profile = COALESCE(item->>'supplier_profile', p.supplier_profile),
    dedicated_transport = COALESCE((item->>'dedicated_transport')::BOOLEAN, p.dedicated_transport),
    ftp_last_sync = NOW()
  FROM jsonb_array_elements(p_updates) AS item
  WHERE p.company_id = p_company_id
    AND p.sku = item->>'sku';
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;
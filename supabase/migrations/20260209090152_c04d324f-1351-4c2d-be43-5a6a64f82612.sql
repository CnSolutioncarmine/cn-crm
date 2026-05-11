-- Add new columns for product status, arrival date, and promotions
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS product_status TEXT DEFAULT 'stock',
ADD COLUMN IF NOT EXISTS next_arrival_date DATE,
ADD COLUMN IF NOT EXISTS is_promo BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS promo_start_date DATE,
ADD COLUMN IF NOT EXISTS promo_end_date DATE,
ADD COLUMN IF NOT EXISTS promo_purchase_price NUMERIC,
ADD COLUMN IF NOT EXISTS regular_purchase_price NUMERIC;

-- Add index for promo products filtering
CREATE INDEX IF NOT EXISTS idx_products_is_promo ON public.products(is_promo) WHERE is_promo = true;

-- Add index for product status filtering
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(product_status);

-- Update the bulk_update_stock function to support new fields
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
    ftp_last_sync = NOW()
  FROM jsonb_array_elements(p_updates) AS item
  WHERE p.company_id = p_company_id
    AND p.sku = item->>'sku';
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;
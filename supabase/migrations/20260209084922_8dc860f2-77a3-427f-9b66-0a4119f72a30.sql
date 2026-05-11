-- Add columns for new product tracking
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS is_new BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS marked_new_at TIMESTAMPTZ;

-- Add comments
COMMENT ON COLUMN products.is_new IS 'Flag from StockFile IsProductNew field';
COMMENT ON COLUMN products.marked_new_at IS 'Timestamp when product was marked as new (badge valid for 7 days)';
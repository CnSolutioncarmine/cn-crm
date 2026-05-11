-- Add subtotal_ex_vat column if not exists for clarity
ALTER TABLE ecommerce_orders ADD COLUMN IF NOT EXISTS subtotal_ex_vat NUMERIC(10,2);

-- Update existing orders to calculate subtotal_ex_vat from subtotal (which incorrectly contains IVA)
-- subtotal_ex_vat = subtotal - vat_amount
UPDATE ecommerce_orders 
SET subtotal_ex_vat = COALESCE(subtotal, 0) - COALESCE(vat_amount, 0)
WHERE subtotal_ex_vat IS NULL;

-- Update trigger to use subtotal_ex_vat for loyalty points (imponibile)
CREATE OR REPLACE FUNCTION trigger_award_order_points()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.payment_status = 'paid' AND (OLD.payment_status IS NULL OR OLD.payment_status != 'paid') THEN
    -- Use subtotal_ex_vat (imponibile) for loyalty points calculation
    PERFORM award_loyalty_points(
      NEW.company_id,
      NEW.user_id,
      NEW.id,
      COALESCE(NEW.subtotal_ex_vat, NEW.subtotal - COALESCE(NEW.vat_amount, 0), 0)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Recreate trigger
DROP TRIGGER IF EXISTS on_ecommerce_order_paid ON ecommerce_orders;
CREATE TRIGGER on_ecommerce_order_paid
AFTER INSERT OR UPDATE ON ecommerce_orders
FOR EACH ROW EXECUTE FUNCTION trigger_award_order_points();
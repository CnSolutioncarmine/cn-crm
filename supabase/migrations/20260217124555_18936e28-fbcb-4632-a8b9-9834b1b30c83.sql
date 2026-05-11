
-- Create trigger function to sync client_payment_methods to ecommerce_user_payment_methods
CREATE OR REPLACE FUNCTION public.sync_client_payment_methods_to_ecommerce()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID;
  v_payment_type TEXT;
BEGIN
  -- Map CRM payment types to storefront types
  v_payment_type := CASE 
    WHEN COALESCE(NEW.payment_type, OLD.payment_type) IN ('stripe', 'carta') THEN 'credit_card'
    WHEN COALESCE(NEW.payment_type, OLD.payment_type) = 'bonifico' THEN 'bank_transfer'
    WHEN COALESCE(NEW.payment_type, OLD.payment_type) = 'paypal' THEN 'paypal'
    ELSE COALESCE(NEW.payment_type, OLD.payment_type)
  END;

  -- On DELETE or when sync_to_ecommerce becomes false
  IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND (NEW.sync_to_ecommerce = false OR NEW.ecommerce_enabled = false OR NEW.is_active = false)) THEN
    -- Remove from all linked users
    FOR v_user_id IN 
      SELECT cu.user_id FROM customer_users cu 
      WHERE cu.client_id = COALESCE(OLD.client_id, NEW.client_id) AND cu.is_active = true
    LOOP
      DELETE FROM ecommerce_user_payment_methods 
      WHERE user_id = v_user_id AND payment_type = v_payment_type;
    END LOOP;
    RETURN COALESCE(NEW, OLD);
  END IF;

  -- On INSERT or UPDATE with sync enabled
  IF NEW.sync_to_ecommerce = true AND NEW.ecommerce_enabled = true AND NEW.is_active = true THEN
    FOR v_user_id IN 
      SELECT cu.user_id FROM customer_users cu 
      WHERE cu.client_id = NEW.client_id AND cu.is_active = true
    LOOP
      INSERT INTO ecommerce_user_payment_methods (user_id, payment_type, is_enabled, notes)
      VALUES (v_user_id, v_payment_type, true, NEW.label)
      ON CONFLICT (user_id, payment_type) DO UPDATE SET
        is_enabled = true,
        notes = EXCLUDED.notes,
        updated_at = now();
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS sync_payment_methods_to_ecommerce ON client_payment_methods;
CREATE TRIGGER sync_payment_methods_to_ecommerce
  AFTER INSERT OR UPDATE OR DELETE ON client_payment_methods
  FOR EACH ROW
  EXECUTE FUNCTION sync_client_payment_methods_to_ecommerce();

-- Add unique constraint to prevent duplicates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ecommerce_user_payment_methods_user_type_unique'
  ) THEN
    ALTER TABLE ecommerce_user_payment_methods 
    ADD CONSTRAINT ecommerce_user_payment_methods_user_type_unique 
    UNIQUE (user_id, payment_type);
  END IF;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

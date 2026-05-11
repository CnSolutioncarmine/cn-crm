
-- Drop existing trigger
DROP TRIGGER IF EXISTS on_carnet_contract_created ON contracts;

-- Recreate function as AFTER trigger compatible
CREATE OR REPLACE FUNCTION public.create_initial_carnet_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.contract_type = 'carnet_ore' AND NEW.carnet_hours IS NOT NULL AND NEW.carnet_hours > 0 THEN
    -- Set carnet_hours_remaining via UPDATE (cannot modify NEW in AFTER trigger)
    UPDATE contracts SET carnet_hours_remaining = NEW.carnet_hours WHERE id = NEW.id;

    -- Insert initial transaction (contract now exists)
    INSERT INTO carnet_transactions (contract_id, company_id, transaction_type, hours, description, created_by)
    VALUES (NEW.id, NEW.company_id, 'initial', NEW.carnet_hours, 'Carico iniziale carnet', auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

-- Recreate trigger as AFTER INSERT
CREATE TRIGGER on_carnet_contract_created
  AFTER INSERT ON contracts
  FOR EACH ROW
  WHEN (NEW.contract_type = 'carnet_ore')
  EXECUTE FUNCTION create_initial_carnet_transaction();

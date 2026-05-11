
-- Add carnet_is_gift to contracts
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS carnet_is_gift boolean DEFAULT false;

-- Add is_gift to carnet_transactions
ALTER TABLE public.carnet_transactions ADD COLUMN IF NOT EXISTS is_gift boolean DEFAULT false;

-- Update trigger to pass is_gift flag
CREATE OR REPLACE FUNCTION public.create_initial_carnet_transaction()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.contract_type = 'carnet_ore' AND NEW.carnet_hours > 0 THEN
    INSERT INTO carnet_transactions (contract_id, transaction_type, hours, description, company_id, is_gift)
    VALUES (NEW.id, 'initial', NEW.carnet_hours, 'Carico iniziale carnet', NEW.company_id, COALESCE(NEW.carnet_is_gift, false));
    
    NEW.carnet_hours_remaining := NEW.carnet_hours;
  END IF;
  RETURN NEW;
END;
$function$;

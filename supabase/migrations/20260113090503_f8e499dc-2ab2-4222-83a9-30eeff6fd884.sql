-- 1. Add new contract types to the enum
ALTER TYPE contract_type ADD VALUE IF NOT EXISTS 'noleggio_finanziato';
ALTER TYPE contract_type ADD VALUE IF NOT EXISTS 'noleggio_diretto';
ALTER TYPE contract_type ADD VALUE IF NOT EXISTS 'carnet_ore';

-- 2. Add new columns to contracts table
ALTER TABLE contracts
ADD COLUMN IF NOT EXISTS installation_cost numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS fee_billing_frequency text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS copies_billing_frequency_mono text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS copies_billing_frequency_color text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS threshold_type text DEFAULT 'relative',
ADD COLUMN IF NOT EXISTS absolute_threshold_mono integer,
ADD COLUMN IF NOT EXISTS absolute_threshold_color integer,
ADD COLUMN IF NOT EXISTS excess_copies_billing_frequency text DEFAULT 'mensile',
ADD COLUMN IF NOT EXISTS carnet_hours numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS carnet_hours_remaining numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS carnet_hourly_rate numeric DEFAULT 0;

-- 3. Create carnet_transactions table
CREATE TABLE IF NOT EXISTS carnet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  transaction_type text NOT NULL CHECK (transaction_type IN ('initial', 'recharge_paid', 'recharge_free', 'usage')),
  hours numeric NOT NULL,
  ticket_id uuid REFERENCES tickets(id) ON DELETE SET NULL,
  description text,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE
);

-- 4. Add carnet columns to tickets table
ALTER TABLE tickets
ADD COLUMN IF NOT EXISTS carnet_hours_used numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS carnet_transaction_id uuid REFERENCES carnet_transactions(id) ON DELETE SET NULL;

-- 5. Enable RLS on carnet_transactions
ALTER TABLE carnet_transactions ENABLE ROW LEVEL SECURITY;

-- 6. Create RLS policies for carnet_transactions
CREATE POLICY "Users can view carnet transactions for their company" 
ON carnet_transactions FOR SELECT 
USING (
  company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert carnet transactions for their company" 
ON carnet_transactions FOR INSERT 
WITH CHECK (
  company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update carnet transactions for their company" 
ON carnet_transactions FOR UPDATE 
USING (
  company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete carnet transactions for their company" 
ON carnet_transactions FOR DELETE 
USING (
  company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
);

-- 7. Create function to generate contract number
CREATE OR REPLACE FUNCTION generate_contract_number(p_contract_type text, p_company_id uuid)
RETURNS text AS $$
DECLARE
  prefix text;
  year_suffix text;
  next_number integer;
  result text;
BEGIN
  -- Determine prefix based on contract type
  CASE p_contract_type
    WHEN 'noleggio_finanziato' THEN prefix := 'FIN';
    WHEN 'noleggio_diretto' THEN prefix := 'NOL';
    WHEN 'carnet_ore' THEN prefix := 'CAR';
    WHEN 'noleggio' THEN prefix := 'NOL';
    WHEN 'full_service' THEN prefix := 'FUL';
    WHEN 'costo_copia' THEN prefix := 'COP';
    WHEN 'manutenzione' THEN prefix := 'MAN';
    ELSE prefix := 'CNT';
  END CASE;
  
  -- Get current year (last 2 digits)
  year_suffix := TO_CHAR(CURRENT_DATE, 'YY');
  
  -- Get next sequential number for this prefix, year, and company
  SELECT COALESCE(MAX(
    CASE 
      WHEN contract_number ~ ('^' || prefix || '[0-9]{5}/' || year_suffix || '$')
      THEN CAST(SUBSTRING(contract_number FROM 4 FOR 5) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO next_number
  FROM contracts
  WHERE company_id = p_company_id
    AND contract_number LIKE prefix || '%/' || year_suffix;
  
  result := prefix || LPAD(next_number::text, 5, '0') || '/' || year_suffix;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 8. Create trigger to auto-generate contract number on insert
CREATE OR REPLACE FUNCTION auto_generate_contract_number()
RETURNS TRIGGER AS $$
BEGIN
  -- Only generate if contract_number is not provided or empty
  IF NEW.contract_number IS NULL OR NEW.contract_number = '' THEN
    NEW.contract_number := generate_contract_number(NEW.contract_type::text, NEW.company_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trigger_auto_contract_number ON contracts;
CREATE TRIGGER trigger_auto_contract_number
  BEFORE INSERT ON contracts
  FOR EACH ROW
  EXECUTE FUNCTION auto_generate_contract_number();

-- 9. Create trigger to create initial carnet transaction
CREATE OR REPLACE FUNCTION create_initial_carnet_transaction()
RETURNS TRIGGER AS $$
BEGIN
  -- Only for carnet_ore contracts with hours > 0
  IF NEW.contract_type = 'carnet_ore' AND NEW.carnet_hours > 0 THEN
    INSERT INTO carnet_transactions (contract_id, transaction_type, hours, description, company_id)
    VALUES (NEW.id, 'initial', NEW.carnet_hours, 'Carico iniziale carnet', NEW.company_id);
    
    -- Set remaining hours to initial hours
    NEW.carnet_hours_remaining := NEW.carnet_hours;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trigger_initial_carnet ON contracts;
CREATE TRIGGER trigger_initial_carnet
  BEFORE INSERT ON contracts
  FOR EACH ROW
  EXECUTE FUNCTION create_initial_carnet_transaction();

-- Add new contract type
ALTER TYPE contract_type ADD VALUE 'noleggio_computer';

-- Add financing_type column
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS financing_type TEXT;

-- Update generate_contract_number function to handle noleggio_computer
CREATE OR REPLACE FUNCTION public.generate_contract_number(p_contract_type text, p_company_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  prefix text;
  year_suffix text;
  next_number integer;
  result text;
BEGIN
  CASE p_contract_type
    WHEN 'noleggio_finanziato' THEN prefix := 'FIN';
    WHEN 'noleggio_diretto' THEN prefix := 'NOL';
    WHEN 'carnet_ore' THEN prefix := 'CAR';
    WHEN 'noleggio' THEN prefix := 'NOL';
    WHEN 'full_service' THEN prefix := 'FUL';
    WHEN 'costo_copia' THEN prefix := 'COP';
    WHEN 'manutenzione' THEN prefix := 'MAN';
    WHEN 'noleggio_computer' THEN prefix := 'CMP';
    ELSE prefix := 'CNT';
  END CASE;
  
  year_suffix := TO_CHAR(CURRENT_DATE, 'YY');
  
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
$function$;

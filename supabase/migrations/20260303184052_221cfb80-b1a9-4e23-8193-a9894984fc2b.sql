
-- Add customer_code column
ALTER TABLE public.clients ADD COLUMN customer_code TEXT;

-- Add composite unique constraint (per company, allows same code across companies)
ALTER TABLE public.clients ADD CONSTRAINT clients_company_customer_code_unique UNIQUE (company_id, customer_code);

-- Function to generate progressive customer codes per company
CREATE OR REPLACE FUNCTION public.generate_customer_code(p_company_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num INTEGER;
BEGIN
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(customer_code FROM 'CLI-([0-9]+)') AS INTEGER)
  ), 0) + 1
  INTO next_num
  FROM public.clients
  WHERE company_id = p_company_id
    AND customer_code ~ '^CLI-[0-9]+$';
  
  RETURN 'CLI-' || LPAD(next_num::TEXT, 5, '0');
END;
$$;

-- Backfill existing clients
DO $$
DECLARE
  r RECORD;
  counter INTEGER;
  current_company UUID := NULL;
BEGIN
  counter := 0;
  FOR r IN 
    SELECT id, company_id 
    FROM public.clients 
    WHERE customer_code IS NULL 
    ORDER BY company_id, created_at ASC
  LOOP
    IF current_company IS DISTINCT FROM r.company_id THEN
      current_company := r.company_id;
      counter := 0;
    END IF;
    counter := counter + 1;
    UPDATE public.clients 
    SET customer_code = 'CLI-' || LPAD(counter::TEXT, 5, '0')
    WHERE id = r.id;
  END LOOP;
END;
$$;

-- Function to renumber invoices after deletion
CREATE OR REPLACE FUNCTION public.renumber_invoices_after_delete(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  year_part TEXT;
  inv RECORD;
  counter INTEGER := 0;
BEGIN
  year_part := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  FOR inv IN
    SELECT id
    FROM invoices
    WHERE company_id = p_company_id
      AND invoice_number LIKE 'FT' || year_part || '-%'
      AND status != 'annullata'
    ORDER BY invoice_date ASC, created_at ASC
  LOOP
    counter := counter + 1;
    UPDATE invoices
    SET invoice_number = 'FT' || year_part || '-' || LPAD(counter::text, 5, '0')
    WHERE id = inv.id;
  END LOOP;
END;
$function$;
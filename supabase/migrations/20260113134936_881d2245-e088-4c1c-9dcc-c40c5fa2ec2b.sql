-- Create trigger function to auto-generate invoice number
CREATE OR REPLACE FUNCTION public.auto_generate_invoice_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Only generate if invoice_number starts with TEMP or is null/empty
  IF NEW.invoice_number IS NULL OR NEW.invoice_number = '' OR NEW.invoice_number LIKE 'TEMP-%' THEN
    NEW.invoice_number := generate_invoice_number(NEW.company_id);
  END IF;
  RETURN NEW;
END;
$function$;

-- Create trigger on invoices table
DROP TRIGGER IF EXISTS trigger_auto_generate_invoice_number ON public.invoices;
CREATE TRIGGER trigger_auto_generate_invoice_number
  BEFORE INSERT ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_generate_invoice_number();
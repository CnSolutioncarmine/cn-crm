CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');

  -- Prevent concurrent inserts from generating the same progressive number
  PERFORM pg_advisory_xact_lock(hashtext('rental_quotes_quote_number_' || year_part));

  SELECT COALESCE(MAX(CAST(SUBSTRING(quote_number FROM 'PRV-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.rental_quotes
  WHERE quote_number LIKE 'PRV-' || year_part || '-%';

  NEW.quote_number := 'PRV-' || year_part || '-' || LPAD(sequence_num::TEXT, 3, '0');

  IF NEW.valid_days IS NOT NULL THEN
    NEW.valid_until := (now() + (NEW.valid_days || ' days')::INTERVAL)::DATE;
  ELSE
    NEW.valid_until := NULL;
  END IF;

  RETURN NEW;
END;
$function$;
-- Add group_number column
ALTER TABLE public.contract_groups ADD COLUMN group_number text UNIQUE;

-- Function to generate next group number
CREATE OR REPLACE FUNCTION public.generate_group_number()
RETURNS TRIGGER AS $$
DECLARE
  current_year text;
  next_seq int;
BEGIN
  current_year := to_char(NOW(), 'YY');
  
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(group_number FROM 3 FOR 4) AS integer)
  ), 0) + 1
  INTO next_seq
  FROM public.contract_groups
  WHERE group_number LIKE '%/' || current_year;
  
  NEW.group_number := 'GC' || LPAD(next_seq::text, 4, '0') || '/' || current_year;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Trigger to auto-assign group_number on insert
CREATE TRIGGER trg_generate_group_number
BEFORE INSERT ON public.contract_groups
FOR EACH ROW
WHEN (NEW.group_number IS NULL)
EXECUTE FUNCTION public.generate_group_number();

-- Backfill existing record
UPDATE public.contract_groups 
SET group_number = 'GC0001/26' 
WHERE id = '1ebb2dce-b75a-4bf2-b376-719dd1694542' AND group_number IS NULL;
-- 1. Create ENUM for ticket category
CREATE TYPE public.ticket_category AS ENUM ('log', 'attivita');

-- 2. Add ticket_category column to tickets table
ALTER TABLE public.tickets 
ADD COLUMN ticket_category public.ticket_category DEFAULT 'log';

-- 3. Create new function for LOG/ATTIVITÀ numbering (L0001/26, A0001/26)
CREATE OR REPLACE FUNCTION public.generate_log_or_activity_number()
RETURNS trigger AS $$
DECLARE
  year_suffix TEXT;
  sequence_num INTEGER;
  prefix TEXT;
BEGIN
  -- Get last 2 digits of current year (e.g., '26' for 2026)
  year_suffix := to_char(now(), 'YY');
  
  -- Determine prefix based on category
  IF NEW.ticket_category = 'attivita' THEN
    prefix := 'A';
  ELSE
    prefix := 'L';
  END IF;
  
  -- Find the next sequence number for this prefix/year/company
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(ticket_number FROM '^[LA]([0-9]+)/[0-9]{2}$') AS INTEGER)
  ), 0) + 1
  INTO sequence_num
  FROM public.tickets
  WHERE ticket_number ~ ('^' || prefix || '[0-9]+/' || year_suffix || '$')
    AND company_id = NEW.company_id;
  
  -- Generate number: L0001/26 or A0001/26
  NEW.ticket_number := prefix || LPAD(sequence_num::TEXT, 4, '0') || '/' || year_suffix;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Drop old trigger and create new one
DROP TRIGGER IF EXISTS set_ticket_number ON public.tickets;

CREATE TRIGGER set_ticket_number
  BEFORE INSERT ON public.tickets
  FOR EACH ROW
  WHEN (NEW.ticket_number IS NULL)
  EXECUTE FUNCTION public.generate_log_or_activity_number();

-- 5. Migrate existing tickets to LOG category
UPDATE public.tickets 
SET ticket_category = 'log' 
WHERE ticket_category IS NULL;

-- 6. Add index for faster queries on ticket_category and parent_ticket_id
CREATE INDEX IF NOT EXISTS idx_tickets_category ON public.tickets(ticket_category);
CREATE INDEX IF NOT EXISTS idx_tickets_parent ON public.tickets(parent_ticket_id) WHERE parent_ticket_id IS NOT NULL;

-- Update the trigger function for new ticket numbering format
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TRIGGER AS $$
DECLARE
  prefix TEXT;
  anno INTEGER;
  next_num INTEGER;
BEGIN
  anno := extract(year from COALESCE(NEW.created_at, now()));
  
  IF NEW.ticket_category = 'log' THEN
    prefix := 'L';
  ELSIF NEW.ticket_category = 'attivita' THEN
    prefix := 'A';
  ELSE
    prefix := 'T';
  END IF;

  SELECT COALESCE(MAX(
    CASE 
      WHEN ticket_number ~ ('^' || prefix || '[0-9]{5}/[0-9]{4}$')
      THEN substring(ticket_number from 2 for 5)::integer
      ELSE 0
    END
  ), 0) + 1
  INTO next_num
  FROM tickets
  WHERE ticket_category = NEW.ticket_category
    AND extract(year from created_at) = anno;

  NEW.ticket_number := prefix || LPAD(next_num::text, 5, '0') || '/' || anno;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Renumber all existing tickets to new format
ALTER TABLE tickets DISABLE TRIGGER trg_protect_closed_log;

WITH numbered_logs AS (
  SELECT id, 
    ROW_NUMBER() OVER (PARTITION BY extract(year from created_at) ORDER BY created_at) as rn,
    extract(year from created_at)::integer as anno
  FROM tickets
  WHERE ticket_category = 'log'
)
UPDATE tickets t
SET ticket_number = 'L' || LPAD(nl.rn::text, 5, '0') || '/' || nl.anno
FROM numbered_logs nl
WHERE t.id = nl.id;

WITH numbered_activities AS (
  SELECT id,
    ROW_NUMBER() OVER (PARTITION BY extract(year from created_at) ORDER BY created_at) as rn,
    extract(year from created_at)::integer as anno
  FROM tickets
  WHERE ticket_category = 'attivita'
)
UPDATE tickets t
SET ticket_number = 'A' || LPAD(na.rn::text, 5, '0') || '/' || na.anno
FROM numbered_activities na
WHERE t.id = na.id;

ALTER TABLE tickets ENABLE TRIGGER trg_protect_closed_log;

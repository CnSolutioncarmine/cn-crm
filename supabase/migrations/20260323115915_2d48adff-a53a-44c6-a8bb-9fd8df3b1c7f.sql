
-- Temporarily disable the closed log protection trigger for renumbering
ALTER TABLE tickets DISABLE TRIGGER trg_protect_closed_log;

-- Renumber logs
WITH numbered_logs AS (
  SELECT id, 
    ROW_NUMBER() OVER (PARTITION BY extract(year from created_at) ORDER BY created_at) as rn,
    extract(year from created_at)::integer as anno
  FROM tickets
  WHERE ticket_category = 'log'
    AND ticket_number NOT LIKE 'L-%'
)
UPDATE tickets t
SET ticket_number = 'L-' || LPAD(nl.rn::text, 5, '0') || '-' || nl.anno
FROM numbered_logs nl
WHERE t.id = nl.id;

-- Renumber activities
WITH numbered_activities AS (
  SELECT id,
    ROW_NUMBER() OVER (PARTITION BY extract(year from created_at) ORDER BY created_at) as rn,
    extract(year from created_at)::integer as anno
  FROM tickets
  WHERE ticket_category = 'attivita'
    AND ticket_number NOT LIKE 'A-%'
)
UPDATE tickets t
SET ticket_number = 'A-' || LPAD(na.rn::text, 5, '0') || '-' || na.anno
FROM numbered_activities na
WHERE t.id = na.id;

-- Re-enable the trigger
ALTER TABLE tickets ENABLE TRIGGER trg_protect_closed_log;

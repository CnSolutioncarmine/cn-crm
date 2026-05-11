-- Update existing meter readings that are missing contract_id
-- Link them to the active contract for their machine based on contract period
UPDATE meter_readings mr
SET contract_id = cm.contract_id
FROM contract_machines cm
JOIN contracts c ON cm.contract_id = c.id
WHERE mr.machine_id = cm.machine_id
  AND mr.contract_id IS NULL
  AND cm.end_date IS NULL
  AND c.status = 'attivo'
  AND mr.reading_date >= c.start_date
  AND (c.end_date IS NULL OR mr.reading_date <= c.end_date);
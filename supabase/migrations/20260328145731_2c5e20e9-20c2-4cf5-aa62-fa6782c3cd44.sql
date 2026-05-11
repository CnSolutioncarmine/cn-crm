
-- Remove duplicate client_locations keeping the oldest record per group
-- Duplicates are identified by same client_id + address + city (+ erp_destination_code if present)
DELETE FROM client_locations
WHERE id NOT IN (
  SELECT DISTINCT ON (client_id, COALESCE(erp_destination_code::text, ''), COALESCE(LOWER(TRIM(address)), ''), COALESCE(LOWER(TRIM(city)), ''))
    id
  FROM client_locations
  ORDER BY client_id, COALESCE(erp_destination_code::text, ''), COALESCE(LOWER(TRIM(address)), ''), COALESCE(LOWER(TRIM(city)), ''), created_at ASC
);

DO $$
DECLARE
  rec RECORD;
  canonical_id TEXT;
  old_ids TEXT[];
  cid_text TEXT;
BEGIN
  FOR rec IN
    SELECT company_id, serial_number
    FROM mps_device_cache
    WHERE serial_number IS NOT NULL
      AND serial_number != ''
      AND mps_device_id LIKE 'agent-%'
    GROUP BY company_id, serial_number
    HAVING COUNT(*) > 1
  LOOP
    canonical_id := 'agent-serial-' || rec.serial_number;
    cid_text := rec.company_id::text;
    
    SELECT array_agg(mps_device_id ORDER BY last_update DESC NULLS LAST)
    INTO old_ids
    FROM mps_device_cache
    WHERE company_id = rec.company_id
      AND serial_number = rec.serial_number
      AND mps_device_id LIKE 'agent-%';
    
    IF old_ids IS NULL OR array_length(old_ids, 1) < 2 THEN
      CONTINUE;
    END IF;
    
    -- machines: company_id is UUID
    UPDATE machines SET mps_device_id = canonical_id, mps_last_sync = NOW()
    WHERE mps_device_id = ANY(old_ids) AND company_id = rec.company_id;
    
    -- agent_alerts: company_id is TEXT
    UPDATE agent_alerts SET mps_device_id = canonical_id
    WHERE mps_device_id = ANY(old_ids) AND company_id = cid_text;
    
    -- agent_readings_history: company_id is TEXT
    UPDATE agent_readings_history SET mps_device_id = canonical_id
    WHERE mps_device_id = ANY(old_ids) AND company_id = cid_text;
    
    -- Delete duplicates, keep the most recent
    DELETE FROM mps_device_cache
    WHERE company_id = rec.company_id
      AND serial_number = rec.serial_number
      AND mps_device_id != old_ids[1];
    
    -- Rename kept entry to canonical ID
    UPDATE mps_device_cache
    SET mps_device_id = canonical_id
    WHERE company_id = rec.company_id
      AND mps_device_id = old_ids[1];
  END LOOP;
  
  -- Also rename all remaining single agent-specific entries to canonical
  UPDATE mps_device_cache
  SET mps_device_id = 'agent-serial-' || serial_number
  WHERE serial_number IS NOT NULL
    AND serial_number != ''
    AND LENGTH(serial_number) > 2
    AND mps_device_id LIKE 'agent-%'
    AND mps_device_id NOT LIKE 'agent-serial-%';
END $$;
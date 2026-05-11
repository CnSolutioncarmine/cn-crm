
-- 1. Funzione per trovare duplicati globali (non per company_id)
CREATE OR REPLACE FUNCTION public.find_all_duplicate_clients()
RETURNS TABLE(master_id uuid, duplicate_id uuid, match_field text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Match by vat_number (P.IVA) - strongest match
  RETURN QUERY
  SELECT DISTINCT ON (c2.id)
    c1.id as master_id,
    c2.id as duplicate_id,
    'vat_number' as match_field
  FROM clients c1
  JOIN clients c2 ON c1.vat_number = c2.vat_number 
    AND c1.company_id = c2.company_id
    AND c1.id < c2.id
  WHERE c1.vat_number IS NOT NULL 
    AND c1.vat_number != ''
    AND length(c1.vat_number) >= 5
  ORDER BY c2.id, 
    -- Prefer master with erp_external_id
    (CASE WHEN c1.erp_external_id IS NOT NULL THEN 0 ELSE 1 END),
    c1.created_at ASC;
END;
$$;

-- 2. Funzione di pulizia massiva
CREATE OR REPLACE FUNCTION public.bulk_merge_duplicates()
RETURNS TABLE(merged_count int, error_count int, errors text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  rec RECORD;
  v_merged int := 0;
  v_errors int := 0;
  v_error_list text[] := ARRAY[]::text[];
  v_result boolean;
BEGIN
  FOR rec IN SELECT * FROM find_all_duplicate_clients() LOOP
    -- Check both records still exist (may have been merged in previous iteration)
    IF EXISTS(SELECT 1 FROM clients WHERE id = rec.duplicate_id) 
       AND EXISTS(SELECT 1 FROM clients WHERE id = rec.master_id) THEN
      
      -- Enrich master with data from duplicate before merging
      UPDATE clients SET
        erp_external_id = COALESCE(clients.erp_external_id, (SELECT erp_external_id FROM clients WHERE id = rec.duplicate_id)),
        email = COALESCE(clients.email, (SELECT email FROM clients WHERE id = rec.duplicate_id)),
        phone = COALESCE(clients.phone, (SELECT phone FROM clients WHERE id = rec.duplicate_id)),
        fiscal_code = COALESCE(clients.fiscal_code, (SELECT fiscal_code FROM clients WHERE id = rec.duplicate_id)),
        pec = COALESCE(clients.pec, (SELECT pec FROM clients WHERE id = rec.duplicate_id)),
        sdi_code = COALESCE(clients.sdi_code, (SELECT sdi_code FROM clients WHERE id = rec.duplicate_id)),
        address = COALESCE(clients.address, (SELECT address FROM clients WHERE id = rec.duplicate_id)),
        city = COALESCE(clients.city, (SELECT city FROM clients WHERE id = rec.duplicate_id)),
        province = COALESCE(clients.province, (SELECT province FROM clients WHERE id = rec.duplicate_id)),
        postal_code = COALESCE(clients.postal_code, (SELECT postal_code FROM clients WHERE id = rec.duplicate_id))
      WHERE clients.id = rec.master_id;

      SELECT merge_duplicate_client(rec.master_id, rec.duplicate_id) INTO v_result;
      IF v_result THEN
        v_merged := v_merged + 1;
      ELSE
        v_errors := v_errors + 1;
        v_error_list := array_append(v_error_list, rec.duplicate_id::text || ' -> ' || rec.master_id::text);
      END IF;
    END IF;
  END LOOP;
  
  RETURN QUERY SELECT v_merged, v_errors, v_error_list;
END;
$$;

-- 3. Trigger per prevenire duplicati futuri su INSERT
CREATE OR REPLACE FUNCTION public.prevent_duplicate_client()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_existing_id uuid;
BEGIN
  -- Check by vat_number (P.IVA)
  IF NEW.vat_number IS NOT NULL AND NEW.vat_number != '' AND length(NEW.vat_number) >= 5 THEN
    SELECT id INTO v_existing_id
    FROM clients 
    WHERE vat_number = NEW.vat_number 
      AND company_id = NEW.company_id
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    LIMIT 1;
    
    IF v_existing_id IS NOT NULL THEN
      -- Instead of failing, merge into existing: update existing with new data and cancel insert
      UPDATE clients SET
        erp_external_id = COALESCE(clients.erp_external_id, NEW.erp_external_id),
        email = COALESCE(clients.email, NEW.email),
        phone = COALESCE(clients.phone, NEW.phone),
        fiscal_code = COALESCE(clients.fiscal_code, NEW.fiscal_code),
        pec = COALESCE(clients.pec, NEW.pec),
        sdi_code = COALESCE(clients.sdi_code, NEW.sdi_code),
        address = COALESCE(clients.address, NEW.address),
        city = COALESCE(clients.city, NEW.city),
        province = COALESCE(clients.province, NEW.province),
        postal_code = COALESCE(clients.postal_code, NEW.postal_code),
        updated_at = now()
      WHERE id = v_existing_id;
      
      RAISE NOTICE 'Client with VAT % already exists (id: %). Enriched existing record.', NEW.vat_number, v_existing_id;
      RETURN NULL; -- Cancel the INSERT
    END IF;
  END IF;
  
  -- Check by fiscal_code if no vat match
  IF NEW.fiscal_code IS NOT NULL AND NEW.fiscal_code != '' AND length(NEW.fiscal_code) >= 5
     AND (NEW.vat_number IS NULL OR NEW.vat_number = '') THEN
    SELECT id INTO v_existing_id
    FROM clients 
    WHERE fiscal_code = NEW.fiscal_code 
      AND company_id = NEW.company_id
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    LIMIT 1;
    
    IF v_existing_id IS NOT NULL THEN
      UPDATE clients SET
        erp_external_id = COALESCE(clients.erp_external_id, NEW.erp_external_id),
        email = COALESCE(clients.email, NEW.email),
        phone = COALESCE(clients.phone, NEW.phone),
        vat_number = COALESCE(clients.vat_number, NEW.vat_number),
        pec = COALESCE(clients.pec, NEW.pec),
        sdi_code = COALESCE(clients.sdi_code, NEW.sdi_code),
        updated_at = now()
      WHERE id = v_existing_id;
      
      RAISE NOTICE 'Client with CF % already exists (id: %). Enriched existing record.', NEW.fiscal_code, v_existing_id;
      RETURN NULL;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS trg_prevent_duplicate_client ON clients;
CREATE TRIGGER trg_prevent_duplicate_client
  BEFORE INSERT ON clients
  FOR EACH ROW
  EXECUTE FUNCTION prevent_duplicate_client();

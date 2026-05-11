
CREATE OR REPLACE FUNCTION public.find_duplicate_clients(p_company_id uuid)
RETURNS TABLE(
  normalized_name text,
  client_ids uuid[],
  erp_ids text[],
  client_count bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT 
    UPPER(TRIM(REGEXP_REPLACE(TRIM(BOTH '.' FROM TRIM(company_name)), '\s+', ' ', 'g'))) as normalized_name,
    ARRAY_AGG(id ORDER BY 
      CASE WHEN erp_external_id IS NOT NULL THEN 0 ELSE 1 END,
      created_at ASC
    ) as client_ids,
    ARRAY_AGG(COALESCE(erp_external_id, '') ORDER BY 
      CASE WHEN erp_external_id IS NOT NULL THEN 0 ELSE 1 END,
      created_at ASC
    ) as erp_ids,
    COUNT(*) as client_count
  FROM clients
  WHERE company_id = p_company_id
    AND company_name IS NOT NULL
    AND TRIM(company_name) != ''
  GROUP BY UPPER(TRIM(REGEXP_REPLACE(TRIM(BOTH '.' FROM TRIM(company_name)), '\s+', ' ', 'g')))
  HAVING COUNT(*) > 1
  ORDER BY COUNT(*) DESC
  LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.merge_duplicate_client(
  p_master_id uuid,
  p_duplicate_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Reassign all foreign key references from duplicate to master
  UPDATE machines SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE contracts SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE tickets SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE invoices SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_contacts SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_locations SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_attachments SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_payment_methods SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_interactions SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE client_profitability SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE conversations SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE customer_ai_conversations SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE customer_appointments SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE customer_commercial_conditions SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE customer_ledger SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE erp_documents SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE loyalty_accounts SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE mps_alert_log SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE payment_reminders SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE payments SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE payments_received SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE sales_documents SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE sales_opportunities SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE sales_quotes SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE toner_orders SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE whatsapp_customer_conversations SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE ai_quotes SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE chat_support_tickets SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE ai_gift_usage_log SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE sales_ai_conversations SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE sales_commissions SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE expense_reports SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE time_entries SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE service_ratings SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE billing_schedules SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  
  -- Handle tables with unique constraints - delete duplicates that would conflict
  DELETE FROM client_tag_assignments WHERE client_id = p_duplicate_id 
    AND tag_id IN (SELECT tag_id FROM client_tag_assignments WHERE client_id = p_master_id);
  UPDATE client_tag_assignments SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  
  DELETE FROM client_template_assignments WHERE client_id = p_duplicate_id;
  DELETE FROM customer_users WHERE client_id = p_duplicate_id 
    AND user_id IN (SELECT user_id FROM customer_users WHERE client_id = p_master_id);
  UPDATE customer_users SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  
  DELETE FROM newsletter_subscribers WHERE client_id = p_duplicate_id;
  DELETE FROM pdf_template_assignments WHERE client_id = p_duplicate_id;
  
  -- Finally delete the duplicate client
  DELETE FROM clients WHERE id = p_duplicate_id;
  
  RETURN true;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'merge_duplicate_client failed for % -> %: %', p_duplicate_id, p_master_id, SQLERRM;
  RETURN false;
END;
$$;

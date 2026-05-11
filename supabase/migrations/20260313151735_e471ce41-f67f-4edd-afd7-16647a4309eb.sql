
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
  UPDATE recurring_ticket_schedules SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE reminder_logs SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE rental_quotes SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE shipments SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE shipment_history SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE stock_movements SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE ticket_sales_leads SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE website_contracts SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE website_materials SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE website_projects SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE website_quotes SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  UPDATE remote_agents SET client_id = p_master_id WHERE client_id = p_duplicate_id;
  
  -- Handle tables with unique constraints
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

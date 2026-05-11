-- Aggiungi trigger audit per le tabelle principali mancanti

-- Trigger per invoices
CREATE TRIGGER audit_invoices 
  AFTER INSERT OR UPDATE OR DELETE ON public.invoices 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per invoice_lines
CREATE TRIGGER audit_invoice_lines 
  AFTER INSERT OR UPDATE OR DELETE ON public.invoice_lines 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per products
CREATE TRIGGER audit_products 
  AFTER INSERT OR UPDATE OR DELETE ON public.products 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per employees
CREATE TRIGGER audit_employees 
  AFTER INSERT OR UPDATE OR DELETE ON public.employees 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per purchase_orders
CREATE TRIGGER audit_purchase_orders 
  AFTER INSERT OR UPDATE OR DELETE ON public.purchase_orders 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per suppliers
CREATE TRIGGER audit_suppliers 
  AFTER INSERT OR UPDATE OR DELETE ON public.suppliers 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per billing_schedules
CREATE TRIGGER audit_billing_schedules 
  AFTER INSERT OR UPDATE OR DELETE ON public.billing_schedules 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per consumables (materiali di consumo)
CREATE TRIGGER audit_consumables 
  AFTER INSERT OR UPDATE OR DELETE ON public.consumables 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Trigger per warehouse_movements (movimenti magazzino)
CREATE TRIGGER audit_warehouse_movements 
  AFTER INSERT OR UPDATE OR DELETE ON public.warehouse_movements 
  FOR EACH ROW EXECUTE FUNCTION log_audit();

-- Indici per performance query audit
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_name ON public.audit_logs(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_record_id ON public.audit_logs(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_company_table ON public.audit_logs(company_id, table_name, created_at DESC);
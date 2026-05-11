
-- Add new ERP sync fields to clients table
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS discount3_percent numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS discount4_percent numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS agent_commission_percent numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_vat_code text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_accounting_code text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_vat_exemption_code text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_transport_code text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_port_code text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS erp_shipping_code text DEFAULT NULL;

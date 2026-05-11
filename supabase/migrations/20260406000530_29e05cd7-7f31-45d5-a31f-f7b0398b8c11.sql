
-- Add delivery_type and installed tracking to agent_supply_deliveries
ALTER TABLE public.agent_supply_deliveries
  ADD COLUMN IF NOT EXISTS delivery_type TEXT DEFAULT 'anticipo',
  ADD COLUMN IF NOT EXISTS installed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS toner_installed BOOLEAN DEFAULT false;

-- Add alert notification emails to agent_instances
ALTER TABLE public.agent_instances
  ADD COLUMN IF NOT EXISTS alert_notification_emails TEXT[] DEFAULT '{}';

ALTER TABLE public.agent_supply_deliveries
ADD COLUMN IF NOT EXISTS ddt_number TEXT,
ADD COLUMN IF NOT EXISTS ddt_date DATE,
ADD COLUMN IF NOT EXISTS consumable_spec_id UUID REFERENCES public.consumable_specifications(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_agent_supply_deliveries_consumable_spec_id 
ON public.agent_supply_deliveries(consumable_spec_id);

CREATE INDEX IF NOT EXISTS idx_agent_supply_deliveries_ddt_number 
ON public.agent_supply_deliveries(ddt_number) WHERE ddt_number IS NOT NULL;

CREATE TABLE public.device_supply_installations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  mps_device_id TEXT NOT NULL,
  agent_instance_id UUID REFERENCES public.agent_instances(id) ON DELETE SET NULL,
  serial_number TEXT,
  supply_description TEXT NOT NULL,
  supply_color TEXT,
  supply_type TEXT NOT NULL DEFAULT 'toner',
  supply_index INTEGER,
  installed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  detection_method TEXT NOT NULL DEFAULT 'level_jump',
  level_before INTEGER,
  level_after INTEGER,
  cartridge_change_count INTEGER,
  matched_consumable_spec_id UUID REFERENCES public.consumable_specifications(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.device_supply_installations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view supply installations for their company"
  ON public.device_supply_installations FOR SELECT TO authenticated
  USING (company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid()));

CREATE INDEX idx_supply_installations_device ON public.device_supply_installations(mps_device_id, installed_at DESC);
CREATE INDEX idx_supply_installations_company ON public.device_supply_installations(company_id);
CREATE INDEX idx_supply_installations_spec ON public.device_supply_installations(matched_consumable_spec_id);

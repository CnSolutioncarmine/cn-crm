
CREATE TABLE public.ticket_device_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE NOT NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  device_default_user TEXT,
  device_default_password TEXT,
  device_changed_user TEXT,
  device_changed_password TEXT,
  pc_name TEXT,
  pc_username TEXT,
  pc_ip TEXT,
  driver_installed TEXT,
  mps_installed BOOLEAN DEFAULT false,
  mps_pc_name TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.ticket_device_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view device configs of their company"
ON public.ticket_device_configs FOR SELECT TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can create device configs for their company"
ON public.ticket_device_configs FOR INSERT TO authenticated
WITH CHECK (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can update device configs of their company"
ON public.ticket_device_configs FOR UPDATE TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can delete device configs of their company"
ON public.ticket_device_configs FOR DELETE TO authenticated
USING (public.user_belongs_to_company(company_id));

CREATE INDEX idx_ticket_device_configs_ticket ON public.ticket_device_configs(ticket_id);
CREATE INDEX idx_ticket_device_configs_machine ON public.ticket_device_configs(machine_id);

CREATE TRIGGER update_ticket_device_configs_updated_at
BEFORE UPDATE ON public.ticket_device_configs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

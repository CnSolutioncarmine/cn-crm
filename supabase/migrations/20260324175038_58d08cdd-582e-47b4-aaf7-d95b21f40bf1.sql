
-- 1. firewall_access_credentials
CREATE TABLE public.firewall_access_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  access_type TEXT NOT NULL CHECK (access_type IN ('a1_admin_cn', 'a2_admin_tech', 'a3_admin_client', 'a4_readonly_client')),
  username TEXT NOT NULL DEFAULT '',
  password TEXT NOT NULL DEFAULT '',
  ip_restriction TEXT,
  mfa_enabled BOOLEAN DEFAULT false,
  custody_method TEXT,
  technician_name TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.firewall_access_credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage firewall credentials" ON public.firewall_access_credentials FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 2. machine_network_config
CREATE TABLE public.machine_network_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  wan_ip TEXT,
  lan_ip TEXT,
  gateway TEXT,
  dns_primary TEXT,
  dns_secondary TEXT,
  firmware_version TEXT,
  vpn_config JSONB DEFAULT '[]'::jsonb,
  remote_access_type TEXT,
  remote_access_details TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.machine_network_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage network config" ON public.machine_network_config FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 3. contract_authorized_contacts
CREATE TABLE public.contract_authorized_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID REFERENCES public.contracts(id) ON DELETE CASCADE,
  machine_id UUID REFERENCES public.machines(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  name TEXT NOT NULL,
  role TEXT,
  email TEXT,
  phone TEXT,
  authorization_type TEXT DEFAULT 'tecnico' CHECK (authorization_type IN ('tecnico', 'privacy', 'emergenza', 'escalation', 'data_breach')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.contract_authorized_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage authorized contacts" ON public.contract_authorized_contacts FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 4. authorized_technicians
CREATE TABLE public.authorized_technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  technician_type TEXT DEFAULT 'interno' CHECK (technician_type IN ('interno', 'subfornitore')),
  name TEXT NOT NULL,
  company_name TEXT,
  scope TEXT,
  role TEXT,
  start_date DATE,
  end_date DATE,
  mfa_enabled BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  perimeter TEXT,
  privilege_level TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.authorized_technicians ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage authorized technicians" ON public.authorized_technicians FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 5. firewall_checklist_items
CREATE TABLE public.firewall_checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  checklist_type TEXT NOT NULL CHECK (checklist_type IN ('attivazione', 'verifica_annuale', 'chiusura')),
  item_label TEXT NOT NULL,
  item_description TEXT,
  result TEXT DEFAULT 'na' CHECK (result IN ('conforme', 'non_conforme', 'na')),
  notes TEXT,
  verified_at TIMESTAMPTZ,
  verified_by UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.firewall_checklist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage firewall checklist" ON public.firewall_checklist_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 6. contract_termination_records
CREATE TABLE public.contract_termination_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  termination_reason TEXT,
  termination_date DATE,
  materials_delivered JSONB DEFAULT '[]'::jsonb,
  checklist_completed BOOLEAN DEFAULT false,
  notes TEXT,
  signed_by_cn TEXT,
  signed_by_client TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.contract_termination_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can manage termination records" ON public.contract_termination_records FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 7. Additional columns on contracts
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS foro_competente TEXT,
  ADD COLUMN IF NOT EXISTS ticket_channels JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS service_hours TEXT,
  ADD COLUMN IF NOT EXISTS sla_critical_hours NUMERIC,
  ADD COLUMN IF NOT EXISTS sla_medium_hours NUMERIC,
  ADD COLUMN IF NOT EXISTS sla_low_hours NUMERIC,
  ADD COLUMN IF NOT EXISTS escalation_contacts JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS data_breach_contacts JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS modification_approval_required BOOLEAN DEFAULT false;


CREATE TABLE public.oid_registries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  brand TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '*',
  category TEXT NOT NULL DEFAULT 'all',
  oid_table_version TEXT NOT NULL DEFAULT '1.0',
  oids JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(brand, model, category, oid_table_version)
);

CREATE INDEX idx_oid_registries_brand_model ON public.oid_registries(brand, model);
CREATE INDEX idx_oid_registries_category ON public.oid_registries(category);

CREATE TABLE public.agent_scan_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_instance_id UUID NOT NULL REFERENCES public.agent_instances(id) ON DELETE CASCADE,
  scan_category TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_scan_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(agent_instance_id, scan_category)
);

CREATE TABLE public.mac_prefix_brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mac_prefix TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mac_prefix ON public.mac_prefix_brands(mac_prefix);

INSERT INTO public.mac_prefix_brands (mac_prefix, brand, description) VALUES
  ('00:26:73', 'ricoh', 'Ricoh Company'),
  ('00:00:74', 'ricoh', 'Ricoh Company (legacy)'),
  ('00:26:AB', 'kyocera', 'Kyocera Mita'),
  ('00:C0:EE', 'kyocera', 'Kyocera Corporation'),
  ('00:17:C8', 'kyocera', 'Kyocera Document Solutions'),
  ('00:1B:A9', 'brother', 'Brother Industries'),
  ('00:80:77', 'brother', 'Brother Industries'),
  ('00:1E:8F', 'canon', 'Canon Inc'),
  ('3C:A5:16', 'canon', 'Canon Inc'),
  ('00:BB:3A', 'canon', 'Canon Inc'),
  ('3C:15:FB', 'hp', 'HP Inc'),
  ('00:1A:4B', 'hp', 'HP (Hewlett-Packard)'),
  ('00:17:08', 'hp', 'Hewlett-Packard'),
  ('00:1B:78', 'hp', 'Hewlett-Packard'),
  ('00:21:5A', 'hp', 'Hewlett-Packard'),
  ('00:25:B3', 'hp', 'Hewlett-Packard'),
  ('3C:D9:2B', 'hp', 'HP Inc'),
  ('F4:CE:46', 'hp', 'HP Inc'),
  ('98:E7:F4', 'hp', 'HP Inc'),
  ('00:00:48', 'epson', 'Seiko Epson'),
  ('64:EB:8C', 'epson', 'Seiko Epson'),
  ('AC:18:26', 'epson', 'Seiko Epson'),
  ('48:44:F7', 'epson', 'Seiko Epson'),
  ('00:00:AA', 'xerox', 'Xerox Corporation'),
  ('00:00:01', 'xerox', 'Xerox Corporation'),
  ('9C:93:4E', 'xerox', 'Xerox Corporation'),
  ('00:80:37', 'sharp', 'Sharp Corporation'),
  ('00:22:F3', 'sharp', 'Sharp Corporation'),
  ('00:00:15', 'konica', 'Konica Minolta'),
  ('00:80:25', 'konica', 'Konica Minolta (Stollmann)');

ALTER TABLE public.oid_registries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_scan_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mac_prefix_brands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read oid_registries" ON public.oid_registries FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can manage oid_registries" ON public.oid_registries FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can read agent_scan_schedules" ON public.agent_scan_schedules FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can manage agent_scan_schedules" ON public.agent_scan_schedules FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can read mac_prefix_brands" ON public.mac_prefix_brands FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Authenticated can manage mac_prefix_brands" ON public.mac_prefix_brands FOR ALL TO authenticated USING (true) WITH CHECK (true);

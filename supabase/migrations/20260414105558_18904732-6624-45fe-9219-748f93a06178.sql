
-- OID Registry: maps OIDs to semantic field names per brand/model
CREATE TABLE public.oid_registry (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  oid TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '*',
  model_pattern TEXT NOT NULL DEFAULT '*',
  field_name TEXT NOT NULL,
  value_type TEXT NOT NULL DEFAULT 'integer',
  transform_rule TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  category TEXT NOT NULL DEFAULT 'counter',
  description TEXT,
  company_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookups
CREATE INDEX idx_oid_registry_oid ON public.oid_registry(oid);
CREATE INDEX idx_oid_registry_brand ON public.oid_registry(brand, model_pattern);
CREATE INDEX idx_oid_registry_field ON public.oid_registry(field_name);

-- Enable RLS
ALTER TABLE public.oid_registry ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read oid_registry"
ON public.oid_registry FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage oid_registry"
ON public.oid_registry FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Raw readings from agent (OID key-value pairs)
CREATE TABLE public.agent_raw_readings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_instance_id UUID REFERENCES public.agent_instances(id),
  company_id TEXT,
  serial_number TEXT NOT NULL,
  ip_address TEXT,
  oid TEXT NOT NULL,
  raw_value TEXT,
  snmp_type TEXT,
  reading_batch_id UUID NOT NULL,
  reading_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_raw_readings_batch ON public.agent_raw_readings(reading_batch_id);
CREATE INDEX idx_raw_readings_serial ON public.agent_raw_readings(serial_number);
CREATE INDEX idx_raw_readings_agent ON public.agent_raw_readings(agent_instance_id);
CREATE INDEX idx_raw_readings_created ON public.agent_raw_readings(created_at);

ALTER TABLE public.agent_raw_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read raw readings"
ON public.agent_raw_readings FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert raw readings"
ON public.agent_raw_readings FOR INSERT TO authenticated WITH CHECK (true);

-- Seed standard OIDs (RFC 3805 + common enterprise OIDs)
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, description, priority) VALUES
-- Standard counters (RFC 3805)
('1.3.6.1.2.1.43.10.2.1.4.1.1', '*', '*', 'counter_total', 'integer', 'counter', 'prtMarkerLifeCount - Total page count', 0),
-- Standard supplies (RFC 3805)
('1.3.6.1.2.1.43.11.1.1.6.1', '*', '*', 'supply_description', 'string', 'supply', 'prtMarkerSuppliesDescription', 0),
('1.3.6.1.2.1.43.11.1.1.8.1', '*', '*', 'supply_max_capacity', 'integer', 'supply', 'prtMarkerSuppliesMaxCapacity', 0),
('1.3.6.1.2.1.43.11.1.1.9.1', '*', '*', 'supply_current_level', 'integer', 'supply', 'prtMarkerSuppliesLevel', 0),
-- Device info
('1.3.6.1.2.1.43.5.1.1.17.1', '*', '*', 'serial_number', 'string', 'info', 'prtGeneralSerialNumber', 0),
('1.3.6.1.2.1.25.3.2.1.3.1', '*', '*', 'device_description', 'string', 'info', 'hrDeviceDescr', 0),
('1.3.6.1.2.1.1.1.0', '*', '*', 'sys_description', 'string', 'info', 'sysDescr', 0),
('1.3.6.1.2.1.1.5.0', '*', '*', 'sys_name', 'string', 'info', 'sysName', 0),
-- Epson enterprise counters
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1', 'Epson', '*', 'counter_total', 'integer', 'counter', 'Epson total pages', 10),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.2', 'Epson', '*', 'counter_color', 'integer', 'counter', 'Epson color pages', 10),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.3', 'Epson', '*', 'counter_mono', 'integer', 'counter', 'Epson mono pages', 10),
-- HP enterprise counters
('1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.5.0', 'HP', '*', 'counter_total', 'integer', 'counter', 'HP total pages', 10),
('1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.6.0', 'HP', '*', 'counter_mono', 'integer', 'counter', 'HP mono pages', 10),
('1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2.7.0', 'HP', '*', 'counter_color', 'integer', 'counter', 'HP color pages', 10),
-- Brother enterprise counters
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.1.0', 'Brother', '*', 'counter_total', 'integer', 'counter', 'Brother total pages', 10),
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.10.0', 'Brother', '*', 'counter_mono', 'integer', 'counter', 'Brother mono pages', 10),
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.11.0', 'Brother', '*', 'counter_color', 'integer', 'counter', 'Brother color pages', 10),
-- Kyocera enterprise counters
('1.3.6.1.4.1.1347.43.10.1.1.12.1.1', 'Kyocera', '*', 'counter_total', 'integer', 'counter', 'Kyocera total pages', 10),
('1.3.6.1.4.1.1347.43.10.1.1.12.1.2', 'Kyocera', '*', 'counter_mono', 'integer', 'counter', 'Kyocera mono pages', 10),
('1.3.6.1.4.1.1347.43.10.1.1.12.1.3', 'Kyocera', '*', 'counter_color', 'integer', 'counter', 'Kyocera color pages', 10),
-- Canon enterprise counters
('1.3.6.1.4.1.1602.1.11.1.3.1.4.101', 'Canon', '*', 'counter_total', 'integer', 'counter', 'Canon total pages', 10),
('1.3.6.1.4.1.1602.1.11.1.3.1.4.112', 'Canon', '*', 'counter_mono', 'integer', 'counter', 'Canon B/W pages', 10),
('1.3.6.1.4.1.1602.1.11.1.3.1.4.108', 'Canon', '*', 'counter_color', 'integer', 'counter', 'Canon color pages', 10),
-- Ricoh enterprise counters
('1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.1', 'Ricoh', '*', 'counter_total', 'integer', 'counter', 'Ricoh total pages', 10),
('1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.2', 'Ricoh', '*', 'counter_mono', 'integer', 'counter', 'Ricoh B/W pages', 10),
('1.3.6.1.4.1.367.3.2.1.2.19.5.1.9.3', 'Ricoh', '*', 'counter_color', 'integer', 'counter', 'Ricoh color pages', 10),
-- Xerox enterprise counters
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.1', 'Xerox', '*', 'counter_total', 'integer', 'counter', 'Xerox total impressions', 10),
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.33', 'Xerox', '*', 'counter_mono', 'integer', 'counter', 'Xerox B/W impressions', 10),
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.34', 'Xerox', '*', 'counter_color', 'integer', 'counter', 'Xerox color impressions', 10),
-- Konica Minolta enterprise counters
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.1.1', 'Konica Minolta', '*', 'counter_total', 'integer', 'counter', 'Konica total pages', 10),
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.1.2', 'Konica Minolta', '*', 'counter_mono', 'integer', 'counter', 'Konica B/W pages', 10),
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.2.1', 'Konica Minolta', '*', 'counter_color', 'integer', 'counter', 'Konica color pages', 10),
-- Sharp enterprise counters
('1.3.6.1.4.1.2385.1.1.19.2.1.0', 'Sharp', '*', 'counter_total', 'integer', 'counter', 'Sharp total pages', 10),
('1.3.6.1.4.1.2385.1.1.19.2.2.0', 'Sharp', '*', 'counter_mono', 'integer', 'counter', 'Sharp B/W pages', 10),
('1.3.6.1.4.1.2385.1.1.19.2.3.0', 'Sharp', '*', 'counter_color', 'integer', 'counter', 'Sharp color pages', 10);

-- Update trigger
CREATE TRIGGER update_oid_registry_updated_at
BEFORE UPDATE ON public.oid_registry
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

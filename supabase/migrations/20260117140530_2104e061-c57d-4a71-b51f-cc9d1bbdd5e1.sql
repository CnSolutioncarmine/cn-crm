-- Tabella per cache dati MPS Monitor
CREATE TABLE public.mps_device_cache (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  mps_device_id TEXT NOT NULL,
  serial_number TEXT,
  machine_id UUID REFERENCES public.machines(id),
  
  -- Device info
  customer_description TEXT,
  office_description TEXT,
  product_brand TEXT,
  product_model TEXT,
  is_offline BOOLEAN DEFAULT false,
  last_update TIMESTAMPTZ,
  installation_date TIMESTAMPTZ,
  
  -- Counters
  counter_mono INTEGER,
  counter_color INTEGER,
  monthly_mono_volume INTEGER,
  monthly_color_volume INTEGER,
  
  -- Toner levels
  toner_black INTEGER,
  toner_cyan INTEGER,
  toner_magenta INTEGER,
  toner_yellow INTEGER,
  
  -- Maintenance kits
  maintenance_kit_black INTEGER,
  maintenance_kit_color INTEGER,
  drum_black INTEGER,
  drum_cyan INTEGER,
  drum_magenta INTEGER,
  drum_yellow INTEGER,
  fuser_unit INTEGER,
  transfer_belt INTEGER,
  transfer_roller INTEGER,
  waste_toner INTEGER,
  
  -- Network info
  ip_address TEXT,
  gateway TEXT,
  subnet_mask TEXT,
  mac_address TEXT,
  host_name TEXT,
  
  -- Status
  device_status TEXT,
  device_status_description TEXT,
  panel_message TEXT,
  last_error_message TEXT,
  
  -- Alerts data (JSON per flessibilità)
  alerts_data JSONB DEFAULT '[]'::jsonb,
  
  -- Cache metadata
  cached_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  CONSTRAINT mps_device_cache_unique UNIQUE (company_id, mps_device_id)
);

-- Enable RLS
ALTER TABLE public.mps_device_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their company MPS cache" 
ON public.mps_device_cache 
FOR SELECT 
USING (company_id IN (SELECT get_user_companies(auth.uid())));

CREATE POLICY "Users can manage their company MPS cache" 
ON public.mps_device_cache 
FOR ALL 
USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Index per lookup veloci
CREATE INDEX idx_mps_device_cache_mps_id ON public.mps_device_cache(mps_device_id);
CREATE INDEX idx_mps_device_cache_machine ON public.mps_device_cache(machine_id);
CREATE INDEX idx_mps_device_cache_company ON public.mps_device_cache(company_id);
CREATE INDEX idx_mps_device_cache_serial ON public.mps_device_cache(serial_number);

-- Trigger per updated_at
CREATE TRIGGER update_mps_device_cache_updated_at
BEFORE UPDATE ON public.mps_device_cache
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Tabella per log sync MPS
CREATE TABLE public.mps_sync_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  sync_type TEXT NOT NULL, -- 'scheduled', 'manual', 'on_demand'
  devices_synced INTEGER DEFAULT 0,
  readings_created INTEGER DEFAULT 0,
  errors_count INTEGER DEFAULT 0,
  error_details JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  status TEXT DEFAULT 'running' -- 'running', 'completed', 'failed'
);

ALTER TABLE public.mps_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their company sync logs" 
ON public.mps_sync_log 
FOR SELECT 
USING (company_id IN (SELECT get_user_companies(auth.uid())));

CREATE POLICY "System can manage sync logs" 
ON public.mps_sync_log 
FOR ALL 
USING (true);
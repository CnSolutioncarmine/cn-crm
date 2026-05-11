-- =====================================================
-- E-COMMERCE SETTINGS TABLES FOR ZINCONEOFFICE.IT
-- =====================================================

-- 1. ECOMMERCE SETTINGS (Configurazione Negozio)
CREATE TABLE public.ecommerce_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  -- Store Info
  store_name TEXT NOT NULL DEFAULT 'Zincone Office',
  store_domain TEXT DEFAULT 'zinconeoffice.it',
  allowed_domains TEXT[] DEFAULT ARRAY['zinconeoffice.it', 'www.zinconeoffice.it', 'localhost:5173'],
  -- Markup e Prezzi
  default_markup_percent NUMERIC(5,2) NOT NULL DEFAULT 25.00,
  min_order_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  vat_rate NUMERIC(5,2) NOT NULL DEFAULT 22.00,
  -- Spedizioni
  free_shipping_threshold NUMERIC(10,2) DEFAULT 100.00,
  default_shipping_cost NUMERIC(10,2) NOT NULL DEFAULT 7.90,
  -- Pagamenti
  enable_stripe BOOLEAN NOT NULL DEFAULT true,
  enable_bank_transfer BOOLEAN NOT NULL DEFAULT true,
  stripe_publishable_key TEXT,
  bank_iban TEXT,
  bank_beneficiary TEXT,
  bank_bic TEXT,
  -- Contatti
  contact_email TEXT,
  contact_phone TEXT,
  -- Status
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

-- 2. ECOMMERCE MARKUP RULES (Regole Ricarico)
CREATE TABLE public.ecommerce_markup_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('category', 'brand', 'sku')),
  rule_value TEXT NOT NULL,
  markup_percent NUMERIC(5,2) NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. ECOMMERCE SHIPPING METHODS (Metodi Spedizione)
CREATE TABLE public.ecommerce_shipping_methods (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  carrier TEXT NOT NULL CHECK (carrier IN ('GLS', 'BRT', 'SDA', 'Poste', 'DHL', 'UPS', 'FedEx', 'Altro')),
  description TEXT,
  base_cost NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  cost_per_kg NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  free_above NUMERIC(10,2),
  min_weight_kg NUMERIC(10,2) DEFAULT 0.00,
  max_weight_kg NUMERIC(10,2) DEFAULT 999.00,
  delivery_days_min INTEGER DEFAULT 1,
  delivery_days_max INTEGER DEFAULT 5,
  tracking_url_template TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. ECOMMERCE SHIPPING ZONES (Zone Spedizione)
CREATE TABLE public.ecommerce_shipping_zones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  provinces TEXT[] DEFAULT '{}',
  regions TEXT[] DEFAULT '{}',
  cap_ranges JSONB DEFAULT '[]',
  extra_cost NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. SUPPLIER FTP CONFIG (Configurazione FTP Fornitore)
CREATE TABLE public.supplier_ftp_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  supplier_name TEXT NOT NULL DEFAULT 'PBS Holding / Desktoo',
  ftp_host TEXT NOT NULL,
  ftp_port INTEGER NOT NULL DEFAULT 21,
  ftp_user TEXT NOT NULL,
  ftp_password_encrypted TEXT,
  products_file_pattern TEXT DEFAULT 'dbweb_*_ItemBase*.xlsx',
  assets_file_pattern TEXT DEFAULT 'dbweb_*_AssetLinks*.xlsx',
  stock_file_pattern TEXT DEFAULT 'DsktStockfile_Sep.csv',
  products_sync_hours INTEGER NOT NULL DEFAULT 4,
  stock_sync_minutes INTEGER NOT NULL DEFAULT 30,
  field_mapping JSONB DEFAULT '{}',
  apply_default_markup BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_products_sync TIMESTAMPTZ,
  last_stock_sync TIMESTAMPTZ,
  last_sync_status TEXT CHECK (last_sync_status IN ('success', 'error', 'running')),
  last_sync_log TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

-- 6. FTP SYNC LOGS (Log Sincronizzazioni)
CREATE TABLE public.ftp_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  config_id UUID REFERENCES public.supplier_ftp_config(id) ON DELETE CASCADE,
  sync_type TEXT NOT NULL CHECK (sync_type IN ('products', 'stock', 'images')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'success', 'error')),
  total_records INTEGER DEFAULT 0,
  inserted INTEGER DEFAULT 0,
  updated INTEGER DEFAULT 0,
  errors INTEGER DEFAULT 0,
  error_details JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX idx_ecommerce_settings_company ON public.ecommerce_settings(company_id);
CREATE INDEX idx_ecommerce_markup_rules_company ON public.ecommerce_markup_rules(company_id);
CREATE INDEX idx_ecommerce_markup_rules_type ON public.ecommerce_markup_rules(rule_type, rule_value);
CREATE INDEX idx_ecommerce_markup_rules_priority ON public.ecommerce_markup_rules(company_id, priority DESC);
CREATE INDEX idx_ecommerce_shipping_methods_company ON public.ecommerce_shipping_methods(company_id);
CREATE INDEX idx_ecommerce_shipping_zones_company ON public.ecommerce_shipping_zones(company_id);
CREATE INDEX idx_supplier_ftp_config_company ON public.supplier_ftp_config(company_id);
CREATE INDEX idx_ftp_sync_logs_company ON public.ftp_sync_logs(company_id);
CREATE INDEX idx_ftp_sync_logs_config ON public.ftp_sync_logs(config_id);

-- =====================================================
-- ENABLE RLS
-- =====================================================

ALTER TABLE public.ecommerce_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_markup_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_shipping_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_ftp_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ftp_sync_logs ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- RLS POLICIES (Utenti autenticati con accesso company)
-- =====================================================

-- ECOMMERCE SETTINGS
CREATE POLICY "ecommerce_settings_select" ON public.ecommerce_settings
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_settings_insert" ON public.ecommerce_settings
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_settings_update" ON public.ecommerce_settings
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_settings_delete" ON public.ecommerce_settings
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- ECOMMERCE MARKUP RULES
CREATE POLICY "ecommerce_markup_rules_select" ON public.ecommerce_markup_rules
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_markup_rules_insert" ON public.ecommerce_markup_rules
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_markup_rules_update" ON public.ecommerce_markup_rules
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_markup_rules_delete" ON public.ecommerce_markup_rules
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- ECOMMERCE SHIPPING METHODS
CREATE POLICY "ecommerce_shipping_methods_select" ON public.ecommerce_shipping_methods
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_methods_insert" ON public.ecommerce_shipping_methods
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_methods_update" ON public.ecommerce_shipping_methods
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_methods_delete" ON public.ecommerce_shipping_methods
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- ECOMMERCE SHIPPING ZONES
CREATE POLICY "ecommerce_shipping_zones_select" ON public.ecommerce_shipping_zones
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_zones_insert" ON public.ecommerce_shipping_zones
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_zones_update" ON public.ecommerce_shipping_zones
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ecommerce_shipping_zones_delete" ON public.ecommerce_shipping_zones
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- SUPPLIER FTP CONFIG
CREATE POLICY "supplier_ftp_config_select" ON public.supplier_ftp_config
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "supplier_ftp_config_insert" ON public.supplier_ftp_config
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "supplier_ftp_config_update" ON public.supplier_ftp_config
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "supplier_ftp_config_delete" ON public.supplier_ftp_config
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- FTP SYNC LOGS
CREATE POLICY "ftp_sync_logs_select" ON public.ftp_sync_logs
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

CREATE POLICY "ftp_sync_logs_insert" ON public.ftp_sync_logs
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM public.employees WHERE user_id = auth.uid())
  );

-- =====================================================
-- TRIGGERS FOR UPDATED_AT
-- =====================================================

CREATE TRIGGER update_ecommerce_settings_updated_at
  BEFORE UPDATE ON public.ecommerce_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ecommerce_markup_rules_updated_at
  BEFORE UPDATE ON public.ecommerce_markup_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ecommerce_shipping_methods_updated_at
  BEFORE UPDATE ON public.ecommerce_shipping_methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ecommerce_shipping_zones_updated_at
  BEFORE UPDATE ON public.ecommerce_shipping_zones
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_supplier_ftp_config_updated_at
  BEFORE UPDATE ON public.supplier_ftp_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
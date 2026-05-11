
-- =====================================================
-- 1. COMPANY VEHICLES TABLE (Automezzi)
-- =====================================================
CREATE TABLE public.company_vehicles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  license_plate VARCHAR(20) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  model VARCHAR(100) NOT NULL,
  year INTEGER,
  vehicle_type VARCHAR(50) DEFAULT 'furgone', -- auto, furgone, moto
  fuel_type VARCHAR(50) DEFAULT 'diesel', -- benzina, diesel, gpl, metano, elettrico, ibrido
  fuel_cost_per_liter NUMERIC(10,2),
  km_cost NUMERIC(10,4), -- costo per km (es. 0.35)
  avg_consumption_km_per_liter NUMERIC(10,2), -- consumo medio km/litro
  current_km INTEGER DEFAULT 0,
  insurance_expiry DATE,
  tax_expiry DATE,
  revision_expiry DATE,
  last_service_date DATE,
  next_service_km INTEGER,
  assigned_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  status VARCHAR(50) DEFAULT 'attivo', -- attivo, manutenzione, dismesso
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_vehicles ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view company vehicles" ON public.company_vehicles
  FOR SELECT USING (true);

CREATE POLICY "Users can insert company vehicles" ON public.company_vehicles
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update company vehicles" ON public.company_vehicles
  FOR UPDATE USING (true);

CREATE POLICY "Users can delete company vehicles" ON public.company_vehicles
  FOR DELETE USING (true);

-- =====================================================
-- 2. SERVICE PRICE LISTS TABLE (Listini prezzi assistenza)
-- =====================================================
CREATE TABLE public.service_price_lists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  -- Diritto fisso di chiamata
  call_fee NUMERIC(10,2) DEFAULT 0,
  call_fee_applies_lab BOOLEAN DEFAULT false, -- se applicare anche a laboratorio
  -- Tariffe orarie
  hourly_rate_onsite NUMERIC(10,2) DEFAULT 0, -- tariffa oraria on-site
  hourly_rate_lab NUMERIC(10,2) DEFAULT 0, -- tariffa oraria laboratorio
  hourly_rate_remote NUMERIC(10,2) DEFAULT 0, -- tariffa oraria remoto
  -- Tariffa giornaliera
  daily_rate NUMERIC(10,2) DEFAULT 0,
  -- Tariffa per attività (forfait)
  activity_rate NUMERIC(10,2) DEFAULT 0,
  -- Costi km
  km_rate NUMERIC(10,4) DEFAULT 0, -- costo per km
  km_threshold_free INTEGER DEFAULT 0, -- km gratuiti prima di addebitare
  round_trip BOOLEAN DEFAULT true, -- calcolare andata e ritorno
  -- Fasce orarie
  overtime_multiplier NUMERIC(10,2) DEFAULT 1.5, -- moltiplicatore fuori orario
  weekend_multiplier NUMERIC(10,2) DEFAULT 2.0, -- moltiplicatore weekend
  holiday_multiplier NUMERIC(10,2) DEFAULT 2.0, -- moltiplicatore festivi
  -- Soglie minime
  min_billable_hours NUMERIC(10,2) DEFAULT 1, -- ore minime fatturabili
  min_billable_km INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.service_price_lists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view service price lists" ON public.service_price_lists
  FOR SELECT USING (true);

CREATE POLICY "Users can insert service price lists" ON public.service_price_lists
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update service price lists" ON public.service_price_lists
  FOR UPDATE USING (true);

CREATE POLICY "Users can delete service price lists" ON public.service_price_lists
  FOR DELETE USING (true);

-- =====================================================
-- 3. ADD PRICE LIST TO CLIENTS (Listino assegnato al cliente)
-- =====================================================
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS service_price_list_id UUID REFERENCES public.service_price_lists(id) ON DELETE SET NULL;

-- =====================================================
-- 4. ADD EMPLOYEE COSTS COLUMNS (RAL + contributi)
-- =====================================================
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS ral NUMERIC(12,2), -- Retribuzione Annua Lorda
ADD COLUMN IF NOT EXISTS employer_contributions_percent NUMERIC(5,2) DEFAULT 30, -- percentuale contributi datore
ADD COLUMN IF NOT EXISTS hourly_cost NUMERIC(10,2), -- costo orario calcolato
ADD COLUMN IF NOT EXISTS assigned_vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE SET NULL;

-- =====================================================
-- 5. ADD TICKET INTERVENTION TYPE AND COSTS
-- =====================================================
ALTER TABLE public.tickets
ADD COLUMN IF NOT EXISTS intervention_type VARCHAR(50) DEFAULT 'on_site', -- on_site, laboratory, remote
ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS price_list_id UUID REFERENCES public.service_price_lists(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS km_traveled NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS travel_time_minutes INTEGER,
ADD COLUMN IF NOT EXISTS labor_hours NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS labor_cost NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS travel_cost NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS call_fee_applied NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS km_cost_applied NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS total_service_cost NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS expense_report_id UUID REFERENCES public.expense_reports(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS client_latitude NUMERIC(12,8),
ADD COLUMN IF NOT EXISTS client_longitude NUMERIC(12,8);

-- =====================================================
-- 6. VEHICLE MAINTENANCE LOG
-- =====================================================
CREATE TABLE public.vehicle_maintenance_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES public.company_vehicles(id) ON DELETE CASCADE,
  maintenance_type VARCHAR(100) NOT NULL, -- revisione, tagliando, riparazione, cambio_gomme, etc
  maintenance_date DATE NOT NULL,
  km_at_maintenance INTEGER,
  cost NUMERIC(12,2),
  description TEXT,
  next_maintenance_date DATE,
  next_maintenance_km INTEGER,
  performed_by VARCHAR(200),
  invoice_number VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.vehicle_maintenance_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage vehicle maintenance" ON public.vehicle_maintenance_log
  FOR ALL USING (true);

-- =====================================================
-- 7. VEHICLE FUEL LOG
-- =====================================================
CREATE TABLE public.vehicle_fuel_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL REFERENCES public.company_vehicles(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  refuel_date DATE NOT NULL,
  km_at_refuel INTEGER NOT NULL,
  liters NUMERIC(10,2) NOT NULL,
  cost_per_liter NUMERIC(10,4),
  total_cost NUMERIC(12,2) NOT NULL,
  fuel_type VARCHAR(50),
  station VARCHAR(200),
  is_full_tank BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.vehicle_fuel_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage vehicle fuel logs" ON public.vehicle_fuel_log
  FOR ALL USING (true);

-- =====================================================
-- 8. TICKET TRAVEL COSTS TABLE (Dettaglio costi viaggio)
-- =====================================================
CREATE TABLE public.ticket_travel_costs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE SET NULL,
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  departure_address TEXT,
  arrival_address TEXT,
  distance_km NUMERIC(10,2),
  travel_time_minutes INTEGER,
  km_cost_rate NUMERIC(10,4),
  total_km_cost NUMERIC(12,2),
  toll_cost NUMERIC(12,2) DEFAULT 0,
  parking_cost NUMERIC(12,2) DEFAULT 0,
  other_costs NUMERIC(12,2) DEFAULT 0,
  notes TEXT,
  calculated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.ticket_travel_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage ticket travel costs" ON public.ticket_travel_costs
  FOR ALL USING (true);

-- =====================================================
-- 9. TRIGGER TO UPDATE VEHICLE TIMESTAMPS
-- =====================================================
CREATE TRIGGER update_company_vehicles_updated_at
  BEFORE UPDATE ON public.company_vehicles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_service_price_lists_updated_at
  BEFORE UPDATE ON public.service_price_lists
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

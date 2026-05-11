
-- ACI cost per km lookup table by brand/model/fuel_type
CREATE TABLE public.aci_km_costs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  fuel_type TEXT,
  year_from INT,
  year_to INT,
  cost_per_km NUMERIC NOT NULL,
  fringe_benefit_25 NUMERIC,
  fringe_benefit_30 NUMERIC,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.aci_km_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read ACI costs"
  ON public.aci_km_costs FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage ACI costs"
  ON public.aci_km_costs FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Index for fast lookup
CREATE INDEX idx_aci_km_costs_lookup ON aci_km_costs (LOWER(brand), LOWER(model));

-- Add monthly_rental_fee to company_vehicles
ALTER TABLE company_vehicles ADD COLUMN IF NOT EXISTS monthly_rental_fee NUMERIC DEFAULT 0;
ALTER TABLE company_vehicles ADD COLUMN IF NOT EXISTS is_rental BOOLEAN DEFAULT false;

-- Seed common Italian fleet vehicles with ACI 2025 rates
INSERT INTO aci_km_costs (brand, model, fuel_type, cost_per_km, notes) VALUES
('FIAT', 'PANDA', 'benzina', 0.3763, 'ACI 2025 - 1.0 70cv'),
('FIAT', 'PANDA', 'gpl', 0.3124, 'ACI 2025 - 1.0 GPL'),
('FIAT', 'PANDA', 'metano', 0.3256, 'ACI 2025 - 0.9 TwinAir Metano'),
('FIAT', 'PANDA VAN', 'benzina', 0.3763, 'ACI 2025 - Van'),
('FIAT', 'PANDA VAN', 'gpl', 0.3124, 'ACI 2025 - Van GPL'),
('FIAT', 'FIORINO', 'diesel', 0.3542, 'ACI 2025 - 1.3 Multijet'),
('FIAT', 'FIORINO', 'benzina', 0.3891, 'ACI 2025 - 1.4'),
('FIAT', 'DOBLO', 'diesel', 0.4012, 'ACI 2025 - 1.6 Multijet'),
('FIAT', 'DUCATO', 'diesel', 0.4825, 'ACI 2025 - 2.3 Multijet'),
('FIAT', '500', 'benzina', 0.3654, 'ACI 2025 - 1.0 70cv'),
('FIAT', '500', 'ibrido', 0.3412, 'ACI 2025 - 1.0 Hybrid'),
('FIAT', '500X', 'diesel', 0.4231, 'ACI 2025 - 1.6 Multijet'),
('FIAT', 'TIPO', 'diesel', 0.3987, 'ACI 2025 - 1.6 Multijet'),
('FIAT', 'TIPO', 'benzina', 0.4123, 'ACI 2025 - 1.0 T3'),
('PEUGEOT', '3008', 'diesel', 0.4567, 'ACI 2025 - 1.5 BlueHDi'),
('PEUGEOT', '3008', 'benzina', 0.4812, 'ACI 2025 - 1.2 PureTech'),
('PEUGEOT', '3008 HYBRID', 'ibrido', 0.3245, 'ACI 2025 - Plug-in Hybrid'),
('PEUGEOT', 'PARTNER', 'diesel', 0.3876, 'ACI 2025 - 1.5 BlueHDi'),
('PEUGEOT', 'EXPERT', 'diesel', 0.4321, 'ACI 2025 - 1.5 BlueHDi'),
('PEUGEOT', '208', 'benzina', 0.3567, 'ACI 2025 - 1.2 PureTech'),
('PEUGEOT', '308', 'diesel', 0.4123, 'ACI 2025 - 1.5 BlueHDi'),
('RENAULT', 'KANGOO', 'diesel', 0.3765, 'ACI 2025 - 1.5 dCi'),
('RENAULT', 'CLIO', 'benzina', 0.3456, 'ACI 2025 - 1.0 TCe'),
('RENAULT', 'CLIO', 'gpl', 0.2987, 'ACI 2025 - 1.0 TCe GPL'),
('VOLKSWAGEN', 'CADDY', 'diesel', 0.4012, 'ACI 2025 - 2.0 TDI'),
('VOLKSWAGEN', 'TRANSPORTER', 'diesel', 0.4567, 'ACI 2025 - 2.0 TDI'),
('VOLKSWAGEN', 'GOLF', 'diesel', 0.4234, 'ACI 2025 - 2.0 TDI'),
('FORD', 'TRANSIT CONNECT', 'diesel', 0.3876, 'ACI 2025 - 1.5 EcoBlue'),
('FORD', 'TRANSIT', 'diesel', 0.4765, 'ACI 2025 - 2.0 EcoBlue'),
('CITROEN', 'BERLINGO', 'diesel', 0.3821, 'ACI 2025 - 1.5 BlueHDi'),
('CITROEN', 'C3', 'benzina', 0.3534, 'ACI 2025 - 1.2 PureTech'),
('TOYOTA', 'YARIS', 'ibrido', 0.3012, 'ACI 2025 - 1.5 Hybrid'),
('TOYOTA', 'COROLLA', 'ibrido', 0.3245, 'ACI 2025 - 1.8 Hybrid'),
('TOYOTA', 'PROACE', 'diesel', 0.4321, 'ACI 2025 - 1.5 D-4D'),
('DACIA', 'DUSTER', 'gpl', 0.2876, 'ACI 2025 - 1.0 TCe GPL'),
('DACIA', 'SANDERO', 'gpl', 0.2654, 'ACI 2025 - 1.0 TCe GPL');

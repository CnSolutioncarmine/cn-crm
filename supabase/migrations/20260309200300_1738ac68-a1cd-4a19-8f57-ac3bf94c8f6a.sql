
-- Table to store daily vehicle telemetry snapshots from Verizon
CREATE TABLE public.vehicle_daily_stats (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE CASCADE NOT NULL,
  stat_date DATE NOT NULL,
  odometer_km NUMERIC(12,2) NULL,
  daily_distance_km NUMERIC(10,2) NULL,
  engine_minutes INTEGER NULL,
  idle_minutes INTEGER NULL,
  estimated_fuel_cost NUMERIC(10,2) NULL,
  fuel_liters NUMERIC(10,2) NULL,
  verizon_vehicle_number TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(vehicle_id, stat_date)
);

-- Enable RLS
ALTER TABLE public.vehicle_daily_stats ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view own company vehicle stats"
  ON public.vehicle_daily_stats
  FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert own company vehicle stats"
  ON public.vehicle_daily_stats
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- Fleet alerts table for idle engine, anomalous km, etc.
CREATE TABLE public.fleet_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE CASCADE NOT NULL,
  alert_type TEXT NOT NULL, -- 'idle_engine', 'anomalous_km', 'expiry_warning', 'geofence_arrival', 'geofence_departure'
  title TEXT NOT NULL,
  message TEXT,
  severity TEXT NOT NULL DEFAULT 'warning', -- 'info', 'warning', 'critical'
  is_read BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.fleet_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own company fleet alerts"
  ON public.fleet_alerts
  FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert own company fleet alerts"
  ON public.fleet_alerts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update own company fleet alerts"
  ON public.fleet_alerts
  FOR UPDATE
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));


-- Maintenance thresholds for predictive maintenance
CREATE TABLE public.vehicle_maintenance_thresholds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE CASCADE,
  maintenance_type TEXT NOT NULL,
  interval_km INTEGER,
  interval_months INTEGER,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.vehicle_maintenance_thresholds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view thresholds for their company" ON public.vehicle_maintenance_thresholds
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage thresholds" ON public.vehicle_maintenance_thresholds
  FOR ALL TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id));

-- Add receipt_photo_url to vehicle_fuel_log for photo receipts
ALTER TABLE public.vehicle_fuel_log ADD COLUMN IF NOT EXISTS receipt_photo_url TEXT;
ALTER TABLE public.vehicle_fuel_log ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;

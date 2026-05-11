
CREATE TABLE public.verizon_vehicle_mappings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES public.company_vehicles(id) ON DELETE CASCADE,
  verizon_vehicle_number TEXT NOT NULL,
  last_lat DOUBLE PRECISION,
  last_lon DOUBLE PRECISION,
  last_speed DOUBLE PRECISION,
  last_heading DOUBLE PRECISION,
  last_address TEXT,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(company_id, verizon_vehicle_number)
);

ALTER TABLE public.verizon_vehicle_mappings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own company mappings"
  ON public.verizon_vehicle_mappings
  FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Admins can manage mappings"
  ON public.verizon_vehicle_mappings
  FOR ALL
  TO authenticated
  USING (public.is_company_admin(auth.uid(), company_id))
  WITH CHECK (public.is_company_admin(auth.uid(), company_id));

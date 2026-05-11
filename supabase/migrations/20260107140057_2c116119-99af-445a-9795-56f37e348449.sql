
-- ENUM TYPE per priorità consegne
CREATE TYPE delivery_priority AS ENUM ('normale', 'urgente');

-- TABELLA ZONE SPEDIZIONI
CREATE TABLE public.shipping_zones (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  colore TEXT NOT NULL DEFAULT '#3b82f6',
  giorno TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view shipping zones" ON public.shipping_zones FOR SELECT USING (true);
CREATE POLICY "HR and Admins can insert shipping zones" ON public.shipping_zones FOR INSERT WITH CHECK (public.is_hr_or_admin(auth.uid()));
CREATE POLICY "HR and Admins can update shipping zones" ON public.shipping_zones FOR UPDATE USING (public.is_hr_or_admin(auth.uid()));
CREATE POLICY "HR and Admins can delete shipping zones" ON public.shipping_zones FOR DELETE USING (public.is_hr_or_admin(auth.uid()));

-- TABELLA CITTA-ZONE
CREATE TABLE public.shipping_zone_cities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  zona_id INTEGER REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  citta TEXT NOT NULL,
  provincia TEXT NOT NULL DEFAULT 'CE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_zone_cities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view zone cities" ON public.shipping_zone_cities FOR SELECT USING (true);
CREATE POLICY "HR and Admins can manage zone cities" ON public.shipping_zone_cities FOR ALL USING (public.is_hr_or_admin(auth.uid()));

-- TABELLA CAP-ZONE
CREATE TABLE public.shipping_zone_caps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cap TEXT NOT NULL,
  citta TEXT,
  provincia TEXT NOT NULL DEFAULT 'CE',
  zona_id INTEGER REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_zone_caps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view zone caps" ON public.shipping_zone_caps FOR SELECT USING (true);
CREATE POLICY "HR and Admins can manage zone caps" ON public.shipping_zone_caps FOR ALL USING (public.is_hr_or_admin(auth.uid()));

-- TABELLA SPEDIZIONI (CONSEGNE)
CREATE TABLE public.shipments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cliente TEXT NOT NULL,
  indirizzo TEXT NOT NULL,
  citta TEXT NOT NULL,
  provincia TEXT NOT NULL DEFAULT 'CE',
  zona_id INTEGER REFERENCES public.shipping_zones(id),
  giorno TEXT,
  items JSONB NOT NULL DEFAULT '[]',
  priorita delivery_priority NOT NULL DEFAULT 'normale',
  ordine_giro INTEGER NOT NULL DEFAULT 1,
  distanza_km NUMERIC NOT NULL DEFAULT 0,
  alert BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  ddt TEXT,
  telefono TEXT,
  email TEXT,
  client_id UUID REFERENCES public.clients(id),
  created_by UUID REFERENCES auth.users(id),
  assigned_to UUID REFERENCES public.employees(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view shipments" ON public.shipments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Authenticated users can insert shipments" ON public.shipments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users can update own or HR/Admin all" ON public.shipments FOR UPDATE 
  USING ((auth.uid() = created_by) OR public.is_hr_or_admin(auth.uid()));
CREATE POLICY "HR and Admins can delete shipments" ON public.shipments FOR DELETE USING (public.is_hr_or_admin(auth.uid()));

-- TABELLA STORICO SPEDIZIONI
CREATE TABLE public.shipment_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shipment_id UUID,
  cliente TEXT NOT NULL,
  indirizzo TEXT NOT NULL,
  citta TEXT NOT NULL,
  provincia TEXT NOT NULL DEFAULT 'CE',
  zona_id INTEGER REFERENCES public.shipping_zones(id),
  giorno TEXT,
  items JSONB NOT NULL DEFAULT '[]',
  priorita delivery_priority NOT NULL DEFAULT 'normale',
  ordine_giro INTEGER NOT NULL DEFAULT 1,
  distanza_km NUMERIC NOT NULL DEFAULT 0,
  note TEXT,
  ddt TEXT,
  telefono TEXT,
  email TEXT,
  client_id UUID REFERENCES public.clients(id),
  completed_by UUID REFERENCES public.employees(id),
  delivery_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.shipment_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view shipment history" ON public.shipment_history FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Authenticated users can insert shipment history" ON public.shipment_history FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "HR and Admins can delete shipment history" ON public.shipment_history FOR DELETE USING (public.is_hr_or_admin(auth.uid()));

-- TRIGGER per updated_at
CREATE TRIGGER update_shipping_zones_updated_at
  BEFORE UPDATE ON public.shipping_zones
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_shipping_zone_cities_updated_at
  BEFORE UPDATE ON public.shipping_zone_cities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_shipping_zone_caps_updated_at
  BEFORE UPDATE ON public.shipping_zone_caps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- Tabella per le impostazioni dell'applicazione
CREATE TABLE public.app_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  value text,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Abilita RLS
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Policy: tutti possono leggere
CREATE POLICY "Everyone can view settings" 
ON public.app_settings 
FOR SELECT 
USING (true);

-- Policy: solo admin/hr possono modificare
CREATE POLICY "HR and Admins can manage settings" 
ON public.app_settings 
FOR ALL 
USING (is_hr_or_admin(auth.uid()));

-- Trigger per updated_at
CREATE TRIGGER update_app_settings_updated_at
BEFORE UPDATE ON public.app_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Inserisci impostazioni predefinite
INSERT INTO public.app_settings (key, value, description) VALUES
('mapbox_token', '', 'Token pubblico di Mapbox per le mappe'),
('sede_logistica_indirizzo', '', 'Indirizzo della sede logistica'),
('sede_logistica_citta', '', 'Città della sede logistica'),
('sede_logistica_cap', '', 'CAP della sede logistica'),
('sede_logistica_lat', '', 'Latitudine della sede logistica'),
('sede_logistica_lon', '', 'Longitudine della sede logistica');

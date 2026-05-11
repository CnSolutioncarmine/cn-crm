-- ============================================================
-- WAVE 1 — Master data: modelli stampante + listino canoni
-- ============================================================

-- 1) dottore_printer_models
CREATE TABLE IF NOT EXISTS public.dottore_printer_models (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  family TEXT NOT NULL CHECK (family IN (
    'mono_printer','mono_mfp','color_printer','color_mfp','high_end_a3'
  )),
  display_name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  tier TEXT NOT NULL DEFAULT 'mid' CHECK (tier IN ('entry','mid','high')),
  supports_a3 BOOLEAN NOT NULL DEFAULT false,
  supports_high_scan_volume BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 100,
  active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dottore_models_active ON public.dottore_printer_models(active);

-- 2) dottore_rental_rates
CREATE TABLE IF NOT EXISTS public.dottore_rental_rates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_code TEXT NOT NULL,
  configuration TEXT NOT NULL CHECK (configuration IN ('standard','medium','full')),
  duration_months INTEGER NOT NULL CHECK (duration_months IN (36, 60)),
  mono_copies_included INTEGER NOT NULL DEFAULT 0,
  color_copies_included INTEGER NOT NULL DEFAULT 0,
  monthly_fee NUMERIC(10,2) NOT NULL,
  vendor_compensation NUMERIC(10,2) NOT NULL DEFAULT 0,
  listino TEXT NOT NULL CHECK (listino IN ('DLL','GRENKE')),
  active_from DATE NOT NULL DEFAULT CURRENT_DATE,
  active_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  needs_review BOOLEAN NOT NULL DEFAULT false,
  review_notes TEXT,
  source_file TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_dottore_rate_unique UNIQUE
    (model_code, configuration, duration_months, mono_copies_included, color_copies_included, listino)
);

CREATE INDEX IF NOT EXISTS idx_dottore_rates_lookup
  ON public.dottore_rental_rates(model_code, configuration, duration_months, is_active);
CREATE INDEX IF NOT EXISTS idx_dottore_rates_review
  ON public.dottore_rental_rates(needs_review) WHERE needs_review = true;

-- 3) Trigger updated_at
DROP TRIGGER IF EXISTS trg_dottore_models_updated_at ON public.dottore_printer_models;
CREATE TRIGGER trg_dottore_models_updated_at
  BEFORE UPDATE ON public.dottore_printer_models
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_dottore_rates_updated_at ON public.dottore_rental_rates;
CREATE TRIGGER trg_dottore_rates_updated_at
  BEFORE UPDATE ON public.dottore_rental_rates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) RLS
ALTER TABLE public.dottore_printer_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dottore_rental_rates ENABLE ROW LEVEL SECURITY;

-- Tutti gli autenticati possono leggere (servono al motore)
DROP POLICY IF EXISTS "authenticated_can_read_models" ON public.dottore_printer_models;
CREATE POLICY "authenticated_can_read_models"
ON public.dottore_printer_models FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "authenticated_can_read_rates" ON public.dottore_rental_rates;
CREATE POLICY "authenticated_can_read_rates"
ON public.dottore_rental_rates FOR SELECT
TO authenticated
USING (true);

-- Solo staff può scrivere
DROP POLICY IF EXISTS "staff_write_models" ON public.dottore_printer_models;
CREATE POLICY "staff_write_models"
ON public.dottore_printer_models FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
);

DROP POLICY IF EXISTS "staff_write_rates" ON public.dottore_rental_rates;
CREATE POLICY "staff_write_rates"
ON public.dottore_rental_rates FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role) OR
  public.has_role(auth.uid(), 'responsabile_commerciale'::app_role) OR
  public.has_role(auth.uid(), 'backoffice_dottore'::app_role)
);

-- 5) Seed dei 6 modelli base
INSERT INTO public.dottore_printer_models
  (code, family, display_name, description, tier, supports_a3, supports_high_scan_volume, sort_order)
VALUES
  ('M5399',   'mono_printer', 'Bizhub M5399',  'Stampante mono A4 entry-level', 'entry', false, false, 10),
  ('M5899',   'mono_mfp',     'Bizhub M5899',  'Multifunzione mono A4',         'entry', false, false, 20),
  ('EP-C800', 'color_printer','Bizhub EP-C800','Stampante colore A4',           'mid',   false, false, 30),
  ('C800',    'color_mfp',    'Bizhub C800',   'Multifunzione colore A4',       'mid',   false, false, 40),
  ('C8100',   'high_end_a3',  'Bizhub C8100',  'Multifunzione colore A3 fascia intermedia', 'high', true, true, 50),
  ('C8101',   'high_end_a3',  'Bizhub C8101',  'Multifunzione colore A3 fascia alta',       'high', true, true, 60)
ON CONFLICT (code) DO UPDATE SET
  family = EXCLUDED.family,
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  tier = EXCLUDED.tier,
  supports_a3 = EXCLUDED.supports_a3,
  supports_high_scan_volume = EXCLUDED.supports_high_scan_volume,
  sort_order = EXCLUDED.sort_order;
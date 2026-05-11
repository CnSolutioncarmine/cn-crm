-- Tabella PM-KIT Toshiba con prezzi e durate
CREATE TABLE public.toshiba_pm_kits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  kit_code VARCHAR(30) NOT NULL,
  part_number VARCHAR(20),
  description VARCHAR(150),
  kit_category VARCHAR(20) NOT NULL DEFAULT 'developer',
  dealer_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  yield_mono INTEGER NOT NULL DEFAULT 100000,
  yield_color INTEGER,
  applicable_models TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT toshiba_pm_kits_category_check CHECK (kit_category IN ('developer', 'fuser', 'roller', 'tbu', 'epu', 'filter', 'motor', 'pm'))
);

-- Tabella associazione modelli-kit
CREATE TABLE public.toshiba_model_kits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  printer_model VARCHAR(50) NOT NULL,
  kit_id UUID REFERENCES public.toshiba_pm_kits(id) ON DELETE CASCADE,
  is_required BOOLEAN NOT NULL DEFAULT true,
  is_color_only BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, printer_model, kit_id)
);

-- Enable RLS
ALTER TABLE public.toshiba_pm_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.toshiba_model_kits ENABLE ROW LEVEL SECURITY;

-- Policies per toshiba_pm_kits
CREATE POLICY "Users can view pm kits" ON public.toshiba_pm_kits
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can manage pm kits" ON public.toshiba_pm_kits
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Policies per toshiba_model_kits
CREATE POLICY "Users can view model kits" ON public.toshiba_model_kits
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can manage model kits" ON public.toshiba_model_kits
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Trigger per updated_at
CREATE TRIGGER update_toshiba_pm_kits_updated_at
  BEFORE UPDATE ON public.toshiba_pm_kits
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
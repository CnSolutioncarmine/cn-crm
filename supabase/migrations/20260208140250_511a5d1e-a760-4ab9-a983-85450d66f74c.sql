-- Tabella storico prezzi concorrenti
CREATE TABLE public.competitor_price_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  source_url TEXT,
  source_name TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL,
  price_includes_vat BOOLEAN DEFAULT true,
  price_ex_vat NUMERIC(12,2),
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  week_number INTEGER NOT NULL,
  year INTEGER NOT NULL,
  search_query TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabella configurazione pricing per prodotto
CREATE TABLE public.product_pricing_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE UNIQUE,
  company_id UUID REFERENCES public.companies(id),
  suggested_price NUMERIC(12,2),
  suggested_price_source TEXT DEFAULT 'manual' CHECK (suggested_price_source IN ('ai', 'manual')),
  auto_apply_suggested BOOLEAN DEFAULT false,
  min_margin_percent NUMERIC(5,2) DEFAULT 10.00,
  last_ai_analysis_at TIMESTAMPTZ,
  last_ai_suggestion JSONB,
  is_suggested_valid BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indici per performance
CREATE INDEX idx_competitor_price_history_product ON public.competitor_price_history(product_id);
CREATE INDEX idx_competitor_price_history_week ON public.competitor_price_history(year, week_number);
CREATE INDEX idx_product_pricing_config_product ON public.product_pricing_config(product_id);

-- Enable RLS
ALTER TABLE public.competitor_price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_pricing_config ENABLE ROW LEVEL SECURITY;

-- RLS Policies per competitor_price_history
CREATE POLICY "Users can view competitor prices" ON public.competitor_price_history
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert competitor prices" ON public.competitor_price_history
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update competitor prices" ON public.competitor_price_history
  FOR UPDATE USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete competitor prices" ON public.competitor_price_history
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- RLS Policies per product_pricing_config
CREATE POLICY "Users can view pricing config" ON public.product_pricing_config
  FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert pricing config" ON public.product_pricing_config
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update pricing config" ON public.product_pricing_config
  FOR UPDATE USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete pricing config" ON public.product_pricing_config
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- Trigger per updated_at
CREATE TRIGGER update_product_pricing_config_updated_at
  BEFORE UPDATE ON public.product_pricing_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
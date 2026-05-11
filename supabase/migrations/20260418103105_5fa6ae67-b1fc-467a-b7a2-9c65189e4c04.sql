
-- 1. Aggiungi colonne a agent_supply_deliveries
ALTER TABLE public.agent_supply_deliveries
ADD COLUMN IF NOT EXISTS estimated_waste_cost numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS installation_photo_url text DEFAULT NULL;

-- 2. Trigger per calcolo automatico costo spreco quando consegna viene installata
CREATE OR REPLACE FUNCTION public.calculate_waste_cost()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost_per_unit numeric;
BEGIN
  -- Calcola solo quando l'installazione viene rilevata e c'è un livello prima
  IF NEW.toner_installed = true 
     AND NEW.level_before_install IS NOT NULL 
     AND NEW.level_before_install > 0
     AND (OLD.toner_installed IS DISTINCT FROM true OR OLD.level_before_install IS DISTINCT FROM NEW.level_before_install)
  THEN
    -- Cerca costo unitario dalla specifica consumabile
    IF NEW.consumable_spec_id IS NOT NULL THEN
      SELECT cost_per_unit INTO v_cost_per_unit
      FROM public.consumable_specifications
      WHERE id = NEW.consumable_spec_id;
      
      IF v_cost_per_unit IS NOT NULL AND v_cost_per_unit > 0 THEN
        NEW.estimated_waste_cost := ROUND((NEW.level_before_install / 100.0) * v_cost_per_unit, 2);
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_calculate_waste_cost ON public.agent_supply_deliveries;
CREATE TRIGGER trg_calculate_waste_cost
BEFORE INSERT OR UPDATE ON public.agent_supply_deliveries
FOR EACH ROW
EXECUTE FUNCTION public.calculate_waste_cost();

-- 3. Vista score virtuosità cliente
CREATE OR REPLACE VIEW public.client_consumable_virtuosity_score AS
SELECT 
  d.client_name,
  d.company_id,
  COUNT(*) FILTER (WHERE d.installation_behavior IS NOT NULL) AS total_installations,
  COUNT(*) FILTER (WHERE d.installation_behavior = 'puntuale') AS puntuali_count,
  COUNT(*) FILTER (WHERE d.installation_behavior = 'anticipata') AS anticipate_count,
  COUNT(*) FILTER (WHERE d.installation_behavior = 'molto_anticipata') AS molto_anticipate_count,
  COALESCE(SUM(d.estimated_waste_cost), 0) AS total_waste_cost,
  CASE 
    WHEN COUNT(*) FILTER (WHERE d.installation_behavior IS NOT NULL) = 0 THEN NULL
    ELSE ROUND(
      (
        (COUNT(*) FILTER (WHERE d.installation_behavior = 'puntuale') * 1.0
       + COUNT(*) FILTER (WHERE d.installation_behavior = 'anticipata') * 0.5
       + COUNT(*) FILTER (WHERE d.installation_behavior = 'molto_anticipata') * 0)
        / NULLIF(COUNT(*) FILTER (WHERE d.installation_behavior IS NOT NULL), 0) * 100
      )::numeric, 1
    )
  END AS virtuosity_score
FROM public.agent_supply_deliveries d
WHERE d.client_name IS NOT NULL
GROUP BY d.client_name, d.company_id;

-- 4. Funzione predict_next_delivery_threshold
CREATE OR REPLACE FUNCTION public.predict_next_delivery_threshold(
  p_client_name text,
  p_device_model text DEFAULT NULL,
  p_supply_type text DEFAULT NULL
)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avg_level numeric;
BEGIN
  SELECT AVG(level_before_install)
  INTO v_avg_level
  FROM public.agent_supply_deliveries
  WHERE client_name = p_client_name
    AND toner_installed = true
    AND level_before_install IS NOT NULL
    AND level_before_install > 0
    AND (p_device_model IS NULL OR device_model = p_device_model)
    AND (p_supply_type IS NULL OR supply_type = p_supply_type)
    AND created_at >= now() - INTERVAL '12 months';
  
  -- Soglia personalizzata = media + 5% buffer; default 15% se nessuno storico
  RETURN COALESCE(v_avg_level + 5, 15);
END;
$$;

-- 5. Bucket storage installation-photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('installation-photos', 'installation-photos', false)
ON CONFLICT (id) DO NOTHING;

-- RLS per bucket installation-photos
-- I clienti caricano nella cartella {client_id}/...
CREATE POLICY "Customers can upload installation photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'installation-photos'
);

CREATE POLICY "Customers can view their installation photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'installation-photos'
);

CREATE POLICY "Authenticated users can delete installation photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'installation-photos'
);

-- Indici per performance
CREATE INDEX IF NOT EXISTS idx_supply_deliveries_status_created 
  ON public.agent_supply_deliveries(status, created_at) 
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_supply_deliveries_behavior 
  ON public.agent_supply_deliveries(installation_behavior) 
  WHERE installation_behavior IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_supply_deliveries_client_name 
  ON public.agent_supply_deliveries(client_name) 
  WHERE client_name IS NOT NULL;

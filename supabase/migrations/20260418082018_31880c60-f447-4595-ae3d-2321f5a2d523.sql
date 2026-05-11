-- 1. Estendi agent_supply_deliveries
ALTER TABLE public.agent_supply_deliveries
  ADD COLUMN IF NOT EXISTS linked_alert_id UUID REFERENCES public.agent_alerts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_anomaly BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS anomaly_reason TEXT,
  ADD COLUMN IF NOT EXISTS anomaly_reason_code TEXT;

CREATE INDEX IF NOT EXISTS idx_supply_deliveries_is_anomaly ON public.agent_supply_deliveries(is_anomaly) WHERE is_anomaly = true;
CREATE INDEX IF NOT EXISTS idx_supply_deliveries_linked_alert ON public.agent_supply_deliveries(linked_alert_id);

-- 2. Catalogo motivazioni anomalia
CREATE TABLE IF NOT EXISTS public.delivery_anomaly_reasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_anomaly_reasons_company ON public.delivery_anomaly_reasons(company_id);
CREATE INDEX IF NOT EXISTS idx_anomaly_reasons_active ON public.delivery_anomaly_reasons(is_active) WHERE is_active = true;

ALTER TABLE public.delivery_anomaly_reasons ENABLE ROW LEVEL SECURITY;

-- Read: globali (company_id IS NULL) o membri dell'azienda
CREATE POLICY "Read anomaly reasons (global or company)"
  ON public.delivery_anomaly_reasons
  FOR SELECT
  TO authenticated
  USING (
    company_id IS NULL
    OR public.user_belongs_to_company(company_id)
  );

-- Insert: solo company-scoped per propria azienda
CREATE POLICY "Insert anomaly reasons (own company)"
  ON public.delivery_anomaly_reasons
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IS NOT NULL
    AND public.user_belongs_to_company(company_id)
  );

-- Update: solo proprie company
CREATE POLICY "Update anomaly reasons (own company)"
  ON public.delivery_anomaly_reasons
  FOR UPDATE
  TO authenticated
  USING (
    company_id IS NOT NULL
    AND public.user_belongs_to_company(company_id)
  );

-- Delete: solo proprie company
CREATE POLICY "Delete anomaly reasons (own company)"
  ON public.delivery_anomaly_reasons
  FOR DELETE
  TO authenticated
  USING (
    company_id IS NOT NULL
    AND public.user_belongs_to_company(company_id)
  );

-- 3. Seed motivazioni di default globali
INSERT INTO public.delivery_anomaly_reasons (company_id, code, label, is_default, is_active)
VALUES
  (NULL, 'customer_request', 'Richiesta cliente', true, true),
  (NULL, 'preventive_stock', 'Scorta preventiva', true, true),
  (NULL, 'alert_not_detected', 'Alert non rilevato dal sistema', true, true),
  (NULL, 'previous_delivery_unused', 'Consegna precedente non installata', true, true),
  (NULL, 'preventive_replacement', 'Sostituzione preventiva pre-evento', true, true),
  (NULL, 'other', 'Altro (specificare)', true, true)
ON CONFLICT (company_id, code) DO NOTHING;
-- Storico messaggi pannello/errori dei dispositivi MPS
CREATE TABLE IF NOT EXISTS public.mps_panel_message_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NULL REFERENCES public.companies(id) ON DELETE SET NULL,
  mps_device_id TEXT NOT NULL,
  serial_number TEXT NULL,
  machine_id UUID NULL,
  message_type TEXT NOT NULL DEFAULT 'panel', -- 'panel' | 'error' | 'status'
  message TEXT NULL,
  previous_message TEXT NULL,
  severity TEXT NOT NULL DEFAULT 'info', -- 'info' | 'warning' | 'critical'
  is_critical BOOLEAN NOT NULL DEFAULT false,
  raw_data JSONB NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pmh_device_recorded
  ON public.mps_panel_message_history (mps_device_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_pmh_company_recorded
  ON public.mps_panel_message_history (company_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_pmh_machine_recorded
  ON public.mps_panel_message_history (machine_id, recorded_at DESC)
  WHERE machine_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pmh_critical
  ON public.mps_panel_message_history (company_id, recorded_at DESC)
  WHERE is_critical = true;

ALTER TABLE public.mps_panel_message_history ENABLE ROW LEVEL SECURITY;

-- Service role full access (used by edge functions)
CREATE POLICY "service role full access pmh"
  ON public.mps_panel_message_history
  FOR ALL
  TO service_role
  USING (true) WITH CHECK (true);

-- Authenticated users can read messages of their company
CREATE POLICY "Users can view panel history of their company"
  ON public.mps_panel_message_history
  FOR SELECT
  TO authenticated
  USING (
    company_id IS NULL
    OR company_id IN (
      SELECT e.company_id FROM public.employees e
      WHERE e.user_id = auth.uid() AND e.status = 'attivo'
    )
  );

-- Allow inserts from authenticated tools / RPCs (service role bypasses anyway)
CREATE POLICY "Authenticated can insert panel history for their company"
  ON public.mps_panel_message_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    company_id IS NULL
    OR company_id IN (
      SELECT e.company_id FROM public.employees e
      WHERE e.user_id = auth.uid() AND e.status = 'attivo'
    )
  );
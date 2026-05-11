-- ============================================================
-- Forzatura fatturazione senza letture: tracciamento e recupero
-- ============================================================
-- Quando una copy_billing_row viene fatturata senza letture reali
-- (override "Fattura senza letture"), la marchiamo come forced_billing.
-- Al periodo successivo, quando arrivano letture nuove, il calcolo
-- naturalmente "assorbe" le copie del periodo forzato perché lo start
-- è l'ultima lettura disponibile prima del periodo successivo.
-- Questi flag servono a:
--  - mostrare un badge "in attesa di letture" sui periodi forzati
--  - segnalare quando il debito è stato chiuso (recupero)
--  - tracciare audit (chi, quando, perché)
-- ============================================================

ALTER TABLE public.copy_billing_rows
  ADD COLUMN IF NOT EXISTS forced_billing boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS forced_reason text,
  ADD COLUMN IF NOT EXISTS forced_at timestamptz,
  ADD COLUMN IF NOT EXISTS forced_by uuid,
  ADD COLUMN IF NOT EXISTS pending_readings_recovered boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pending_recovered_at timestamptz,
  ADD COLUMN IF NOT EXISTS pending_recovered_by_row_id uuid REFERENCES public.copy_billing_rows(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_copy_billing_rows_forced_open
  ON public.copy_billing_rows (contract_id, counter_group_id, period_to)
  WHERE forced_billing = true AND pending_readings_recovered = false;

COMMENT ON COLUMN public.copy_billing_rows.forced_billing IS
  'TRUE quando la riga è stata fatturata senza letture reali (override manuale).';
COMMENT ON COLUMN public.copy_billing_rows.forced_reason IS
  'Motivazione fornita dall''utente al momento della forzatura.';
COMMENT ON COLUMN public.copy_billing_rows.pending_readings_recovered IS
  'TRUE quando un periodo successivo con letture reali ha "assorbito" le copie di questo periodo forzato.';

-- ============================================================
-- Trigger: quando arriva una nuova meter_reading, marca tutti i
-- copy_billing_rows precedenti dello stesso contratto/counter_group
-- come "recuperati" (pending_readings_recovered=true)
-- ============================================================

CREATE OR REPLACE FUNCTION public.mark_forced_periods_recovered()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_contract_machine_id uuid;
BEGIN
  -- Trova le contract_machines che usano questa machine
  -- e marca i copy_billing_rows forzati ancora aperti per i loro counter_groups
  -- con period_to <= reading_date (tutti i periodi forzati precedenti).
  UPDATE public.copy_billing_rows cbr
     SET pending_readings_recovered = true,
         pending_recovered_at = now(),
         updated_at = now()
   WHERE cbr.forced_billing = true
     AND cbr.pending_readings_recovered = false
     AND cbr.period_to <= NEW.reading_date
     AND cbr.counter_group_id IN (
       SELECT cgm.counter_group_id
         FROM public.counter_group_machines cgm
         JOIN public.contract_machines cm ON cm.id = cgm.contract_machine_id
        WHERE cm.machine_id = NEW.machine_id
     );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mark_forced_periods_recovered ON public.meter_readings;
CREATE TRIGGER trg_mark_forced_periods_recovered
  AFTER INSERT ON public.meter_readings
  FOR EACH ROW
  EXECUTE FUNCTION public.mark_forced_periods_recovered();
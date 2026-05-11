
-- Storico modifiche preventivi Dottore
CREATE TABLE IF NOT EXISTS public.dottore_preventivi_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  preventivo_id uuid NOT NULL REFERENCES public.dottore_preventivi(id) ON DELETE CASCADE,
  changed_by uuid,
  change_type text NOT NULL,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dottore_prev_history_prev ON public.dottore_preventivi_history(preventivo_id, created_at DESC);

ALTER TABLE public.dottore_preventivi_history ENABLE ROW LEVEL SECURITY;

-- Vendor vede storico dei propri preventivi; staff vede tutto
CREATE POLICY "history select own or staff"
ON public.dottore_preventivi_history
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.dottore_preventivi p
    WHERE p.id = dottore_preventivi_history.preventivo_id
      AND (p.vendor_id = auth.uid()
           OR public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'responsabile_commerciale'::app_role))
  )
);

CREATE POLICY "history insert own or staff"
ON public.dottore_preventivi_history
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.dottore_preventivi p
    WHERE p.id = dottore_preventivi_history.preventivo_id
      AND (p.vendor_id = auth.uid()
           OR public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'responsabile_commerciale'::app_role))
  )
);

-- Trigger: log automatico ad ogni UPDATE significativo
CREATE OR REPLACE FUNCTION public.log_dottore_preventivo_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_diff jsonb := '{}'::jsonb;
  v_type text := 'update';
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    v_type := 'status_change';
    v_diff := v_diff || jsonb_build_object('status', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;
  IF NEW.monthly_fee IS DISTINCT FROM OLD.monthly_fee THEN
    v_diff := v_diff || jsonb_build_object('monthly_fee', jsonb_build_object('from', OLD.monthly_fee, 'to', NEW.monthly_fee));
  END IF;
  IF NEW.duration_months IS DISTINCT FROM OLD.duration_months THEN
    v_diff := v_diff || jsonb_build_object('duration_months', jsonb_build_object('from', OLD.duration_months, 'to', NEW.duration_months));
  END IF;
  IF NEW.copy_package_mono IS DISTINCT FROM OLD.copy_package_mono THEN
    v_diff := v_diff || jsonb_build_object('copy_package_mono', jsonb_build_object('from', OLD.copy_package_mono, 'to', NEW.copy_package_mono));
  END IF;
  IF NEW.copy_package_color IS DISTINCT FROM OLD.copy_package_color THEN
    v_diff := v_diff || jsonb_build_object('copy_package_color', jsonb_build_object('from', OLD.copy_package_color, 'to', NEW.copy_package_color));
  END IF;
  IF NEW.configuration IS DISTINCT FROM OLD.configuration THEN
    v_diff := v_diff || jsonb_build_object('configuration', jsonb_build_object('from', OLD.configuration, 'to', NEW.configuration));
  END IF;
  IF NEW.recommended_model_code IS DISTINCT FROM OLD.recommended_model_code THEN
    v_diff := v_diff || jsonb_build_object('recommended_model_code', jsonb_build_object('from', OLD.recommended_model_code, 'to', NEW.recommended_model_code));
  END IF;
  IF NEW.notes IS DISTINCT FROM OLD.notes THEN
    v_diff := v_diff || jsonb_build_object('notes', jsonb_build_object('from', OLD.notes, 'to', NEW.notes));
  END IF;
  IF NEW.perdita_reason IS DISTINCT FROM OLD.perdita_reason THEN
    v_diff := v_diff || jsonb_build_object('perdita_reason', jsonb_build_object('from', OLD.perdita_reason, 'to', NEW.perdita_reason));
  END IF;

  IF v_diff <> '{}'::jsonb THEN
    INSERT INTO public.dottore_preventivi_history(preventivo_id, changed_by, change_type, diff)
    VALUES (NEW.id, auth.uid(), v_type, v_diff);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_dottore_preventivo_changes ON public.dottore_preventivi;
CREATE TRIGGER trg_log_dottore_preventivo_changes
AFTER UPDATE ON public.dottore_preventivi
FOR EACH ROW
EXECUTE FUNCTION public.log_dottore_preventivo_changes();

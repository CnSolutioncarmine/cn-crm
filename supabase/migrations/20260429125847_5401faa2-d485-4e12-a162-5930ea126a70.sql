
-- =========================================================================
-- 1) Match modelli Dottore <-> CRM (machine_models)
-- =========================================================================
ALTER TABLE public.dottore_printer_models
  ADD COLUMN IF NOT EXISTS crm_model_id uuid REFERENCES public.machine_models(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dottore_printer_models_crm_model_id
  ON public.dottore_printer_models(crm_model_id);

-- =========================================================================
-- 2) Trigger: difensivo su dottore_prospects.vendor_id
--    Se vendor_id non viene fornito esplicitamente, lo deriva dall'utente loggato.
--    NON solleva eccezione se manca: la NOT NULL già esistente lo farà.
-- =========================================================================
CREATE OR REPLACE FUNCTION public.dottore_prospects_set_vendor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.vendor_id IS NULL THEN
    NEW.vendor_id := public.get_dottore_vendor_id(auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dottore_prospects_set_vendor ON public.dottore_prospects;
CREATE TRIGGER trg_dottore_prospects_set_vendor
  BEFORE INSERT ON public.dottore_prospects
  FOR EACH ROW
  EXECUTE FUNCTION public.dottore_prospects_set_vendor();

-- =========================================================================
-- 3) Status history + notifiche su dottore_pratiche
-- =========================================================================

-- Garantisce default su status_history (jsonb già esistente)
ALTER TABLE public.dottore_pratiche
  ALTER COLUMN status_history SET DEFAULT '[]'::jsonb;

-- Funzione: append entry a status_history e notifica i responsabili commerciali
CREATE OR REPLACE FUNCTION public.dottore_pratiche_on_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  notify_statuses text[] := ARRAY[
    'documenti_ricevuti',
    'invio_finanziaria',
    'approvata_finanziaria',
    'rifiutata_finanziaria',
    'macchina_disponibile',
    'installazione_pianificata',
    'installata'
  ];
  status_text text;
  status_label text;
  prospect_name text;
  rec record;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    -- Append to status_history
    NEW.status_history := COALESCE(NEW.status_history, '[]'::jsonb) || jsonb_build_object(
      'from', OLD.status::text,
      'to',   NEW.status::text,
      'at',   to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'by',   COALESCE(auth.uid()::text, 'system')
    );

    -- Notifiche solo per stati chiave
    status_text := NEW.status::text;
    IF status_text = ANY(notify_statuses) THEN
      status_label := CASE status_text
        WHEN 'documenti_ricevuti'        THEN 'Documenti ricevuti'
        WHEN 'invio_finanziaria'         THEN 'Invio finanziaria'
        WHEN 'approvata_finanziaria'     THEN 'Approvata finanziaria'
        WHEN 'rifiutata_finanziaria'     THEN 'Rifiutata finanziaria'
        WHEN 'macchina_disponibile'      THEN 'Macchina disponibile'
        WHEN 'installazione_pianificata' THEN 'Installazione pianificata'
        WHEN 'installata'                THEN 'Installata'
        ELSE status_text
      END;

      -- Recupera nome prospect (best-effort)
      SELECT business_name INTO prospect_name
      FROM public.dottore_prospects WHERE id = NEW.prospect_id;

      -- Notifica tutti gli utenti con ruolo responsabile_commerciale
      FOR rec IN
        SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        WHERE ur.role = 'responsabile_commerciale'::app_role
      LOOP
        INSERT INTO public.notifications (
          user_id, type, title, message, reference_type, reference_id
        ) VALUES (
          rec.user_id,
          'dottore_pratica_status',
          'Pratica Dottore ' || NEW.numero || ' → ' || status_label,
          COALESCE('Cliente: ' || prospect_name || '. ', '') ||
            'Stato pratica aggiornato a "' || status_label || '".',
          'dottore_pratica',
          NEW.id
        );
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dottore_pratiche_status_change ON public.dottore_pratiche;
CREATE TRIGGER trg_dottore_pratiche_status_change
  BEFORE UPDATE OF status ON public.dottore_pratiche
  FOR EACH ROW
  EXECUTE FUNCTION public.dottore_pratiche_on_status_change();

-- =========================================================================
-- 4) Policy RLS: responsabile_commerciale vede e gestisce le pratiche Dottore
-- =========================================================================
DROP POLICY IF EXISTS "resp_commerciale sees pratiche" ON public.dottore_pratiche;
CREATE POLICY "resp_commerciale sees pratiche"
  ON public.dottore_pratiche
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role));

DROP POLICY IF EXISTS "resp_commerciale updates pratiche" ON public.dottore_pratiche;
CREATE POLICY "resp_commerciale updates pratiche"
  ON public.dottore_pratiche
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role));

-- Resp. commerciale può anche vedere preventivi/prospects/attachments delle pratiche
DROP POLICY IF EXISTS "resp_commerciale sees preventivi" ON public.dottore_preventivi;
CREATE POLICY "resp_commerciale sees preventivi"
  ON public.dottore_preventivi
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role));

DROP POLICY IF EXISTS "resp_commerciale sees prospects" ON public.dottore_prospects;
CREATE POLICY "resp_commerciale sees prospects"
  ON public.dottore_prospects
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role));

DROP POLICY IF EXISTS "resp_commerciale sees attachments" ON public.dottore_preventivo_attachments;
CREATE POLICY "resp_commerciale sees attachments"
  ON public.dottore_preventivo_attachments
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_commerciale'::app_role));

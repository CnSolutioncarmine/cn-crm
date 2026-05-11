
CREATE OR REPLACE FUNCTION public.notify_vendor_on_pratica_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status_label text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.vendor_id IS NOT NULL THEN
    v_status_label := CASE NEW.status::text
      WHEN 'nuova' THEN 'Nuova'
      WHEN 'in_lavorazione' THEN 'In lavorazione'
      WHEN 'documenti_ok' THEN 'Documenti OK'
      WHEN 'in_attesa_consegna' THEN 'In attesa consegna'
      WHEN 'consegnata' THEN 'Consegnata'
      WHEN 'installata' THEN 'Installata'
      WHEN 'completata' THEN 'Completata'
      WHEN 'annullata' THEN 'Annullata'
      ELSE NEW.status::text
    END;

    INSERT INTO public.user_notifications (user_id, title, message, notification_type, link)
    VALUES (
      NEW.vendor_id,
      'Pratica ' || COALESCE(NEW.numero, '') || ' → ' || v_status_label,
      'Lo stato della tua pratica è stato aggiornato.',
      'dottore_pratica_status',
      '/dottore/pratiche'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_vendor_pratica_status ON public.dottore_pratiche;
CREATE TRIGGER trg_notify_vendor_pratica_status
AFTER UPDATE ON public.dottore_pratiche
FOR EACH ROW
EXECUTE FUNCTION public.notify_vendor_on_pratica_status_change();

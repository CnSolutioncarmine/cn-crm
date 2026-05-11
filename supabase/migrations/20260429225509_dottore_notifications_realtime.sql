-- =========================================================
-- Notifiche Dottore: trigger DB + Realtime
-- =========================================================

CREATE OR REPLACE FUNCTION public._dottore_pratica_status_label(_s public.dottore_pratica_status)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _s::text
    WHEN 'in_attesa_documenti' THEN 'In attesa documenti'
    WHEN 'documenti_ricevuti' THEN 'Documenti ricevuti'
    WHEN 'invio_finanziaria' THEN 'Invio in finanziaria'
    WHEN 'in_valutazione_finanziaria' THEN 'In valutazione finanziaria'
    WHEN 'approvata_finanziaria' THEN 'Approvata dalla finanziaria'
    WHEN 'rifiutata_finanziaria' THEN 'Rifiutata dalla finanziaria'
    WHEN 'ordine_macchina' THEN 'Ordine macchina'
    WHEN 'macchina_in_arrivo' THEN 'Macchina in arrivo'
    WHEN 'macchina_disponibile' THEN 'Macchina disponibile'
    WHEN 'installazione_pianificata' THEN 'Installazione pianificata'
    WHEN 'installata' THEN 'Installata'
    WHEN 'collaudo' THEN 'In collaudo'
    WHEN 'attiva' THEN 'Attiva'
    WHEN 'sospesa' THEN 'Sospesa'
    WHEN 'chiusa' THEN 'Chiusa'
    ELSE _s::text
  END
$$;

CREATE OR REPLACE FUNCTION public._dottore_preventivo_status_label(_s public.dottore_preventivo_status)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _s::text
    WHEN 'bozza' THEN 'Bozza'
    WHEN 'inviato' THEN 'Inviato'
    WHEN 'accettato' THEN 'Accettato'
    WHEN 'rifiutato' THEN 'Rifiutato'
    WHEN 'perso' THEN 'Perso'
    WHEN 'in_pratica' THEN 'In pratica'
    WHEN 'archiviato' THEN 'Archiviato'
    ELSE _s::text
  END
$$;

CREATE OR REPLACE FUNCTION public._dottore_insert_notification(
  _user_id uuid, _title text, _message text, _type text, _link text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _user_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.user_notifications
    (user_id, title, message, notification_type, link, is_read)
  VALUES (_user_id, _title, _message, _type, _link, false);
END;
$$;

-- 1) Cambio stato pratica
CREATE OR REPLACE FUNCTION public.notify_dottore_pratica_status_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_vendor_user uuid; v_manager_user uuid;
  v_title text; v_msg text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  SELECT user_id, manager_user_id INTO v_vendor_user, v_manager_user
  FROM public.dottore_vendors WHERE id = NEW.vendor_id;

  v_title := 'Pratica ' || COALESCE(NEW.numero, '') || ' → ' ||
             public._dottore_pratica_status_label(NEW.status);
  v_msg := 'Stato aggiornato da "' || public._dottore_pratica_status_label(OLD.status) ||
           '" a "' || public._dottore_pratica_status_label(NEW.status) || '".';

  PERFORM public._dottore_insert_notification(
    v_vendor_user, v_title, v_msg, 'dottore_pratica_status', '/dottore/pratiche'
  );
  IF v_manager_user IS NOT NULL AND v_manager_user IS DISTINCT FROM v_vendor_user THEN
    PERFORM public._dottore_insert_notification(
      v_manager_user, v_title, v_msg, 'dottore_pratica_status', '/venditori-esterni'
    );
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_dottore_pratica_status ON public.dottore_pratiche;
CREATE TRIGGER trg_notify_dottore_pratica_status
AFTER UPDATE OF status ON public.dottore_pratiche
FOR EACH ROW EXECUTE FUNCTION public.notify_dottore_pratica_status_change();

-- 2) Cambio stato preventivo
CREATE OR REPLACE FUNCTION public.notify_dottore_preventivo_status_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_vendor_user uuid; v_manager_user uuid;
  v_title text; v_msg text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  SELECT user_id, manager_user_id INTO v_vendor_user, v_manager_user
  FROM public.dottore_vendors WHERE id = NEW.vendor_id;

  v_title := 'Preventivo ' || COALESCE(NEW.numero, '') || ' → ' ||
             public._dottore_preventivo_status_label(NEW.status);
  v_msg := 'Stato aggiornato da "' || public._dottore_preventivo_status_label(OLD.status) ||
           '" a "' || public._dottore_preventivo_status_label(NEW.status) || '".';

  PERFORM public._dottore_insert_notification(
    v_vendor_user, v_title, v_msg, 'dottore_preventivo_status', '/dottore/preventivi'
  );
  IF v_manager_user IS NOT NULL AND v_manager_user IS DISTINCT FROM v_vendor_user THEN
    PERFORM public._dottore_insert_notification(
      v_manager_user, v_title, v_msg, 'dottore_preventivo_status', '/venditori-esterni'
    );
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_dottore_preventivo_status ON public.dottore_preventivi;
CREATE TRIGGER trg_notify_dottore_preventivo_status
AFTER UPDATE OF status ON public.dottore_preventivi
FOR EACH ROW EXECUTE FUNCTION public.notify_dottore_preventivo_status_change();

-- 3) Nuovo messaggio thread pratica
CREATE OR REPLACE FUNCTION public.notify_dottore_pratica_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_numero text; v_vendor_id uuid;
  v_vendor_user uuid; v_manager_user uuid;
  v_title text; v_excerpt text;
BEGIN
  SELECT p.numero, p.vendor_id INTO v_numero, v_vendor_id
  FROM public.dottore_pratiche p WHERE p.id = NEW.pratica_id;

  SELECT user_id, manager_user_id INTO v_vendor_user, v_manager_user
  FROM public.dottore_vendors WHERE id = v_vendor_id;

  v_title := 'Nuovo messaggio su pratica ' || COALESCE(v_numero, '');
  v_excerpt := COALESCE(NEW.author_name, NEW.author_role) || ': ' || left(NEW.body, 140);

  IF NEW.author_role = 'vendor' THEN
    PERFORM public._dottore_insert_notification(
      v_manager_user, v_title, v_excerpt, 'dottore_pratica_message', '/venditori-esterni'
    );
  ELSE
    IF v_vendor_user IS NOT NULL AND v_vendor_user IS DISTINCT FROM NEW.author_id THEN
      PERFORM public._dottore_insert_notification(
        v_vendor_user, v_title, v_excerpt, 'dottore_pratica_message', '/dottore/pratiche'
      );
    END IF;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_dottore_pratica_message ON public.dottore_pratiche_messages;
CREATE TRIGGER trg_notify_dottore_pratica_message
AFTER INSERT ON public.dottore_pratiche_messages
FOR EACH ROW EXECUTE FUNCTION public.notify_dottore_pratica_message();

-- 4) Realtime publication + REPLICA IDENTITY FULL
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='user_notifications')
  THEN EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications'; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='dottore_pratiche')
  THEN EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.dottore_pratiche'; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='dottore_preventivi')
  THEN EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.dottore_preventivi'; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='dottore_pratiche_messages')
  THEN EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.dottore_pratiche_messages'; END IF;
END $$;

ALTER TABLE public.user_notifications REPLICA IDENTITY FULL;
ALTER TABLE public.dottore_pratiche REPLICA IDENTITY FULL;
ALTER TABLE public.dottore_preventivi REPLICA IDENTITY FULL;
ALTER TABLE public.dottore_pratiche_messages REPLICA IDENTITY FULL;

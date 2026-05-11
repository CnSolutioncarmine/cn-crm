-- Self-service profilo Vendor Dottore: aggiunge first_name/last_name e
-- limita i campi che il vendor può modificare su se stesso.

ALTER TABLE public.dottore_vendors
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name  TEXT;

-- Best-effort populate da display_name esistente (split sul primo spazio,
-- ripulendo eventuali parentesi tipo "(Admin Test)").
UPDATE public.dottore_vendors v
SET
  first_name = COALESCE(v.first_name, NULLIF(split_part(regexp_replace(v.display_name, '\s*\(.*\)\s*$', ''), ' ', 1), '')),
  last_name  = COALESCE(v.last_name,  NULLIF(btrim(substr(regexp_replace(v.display_name, '\s*\(.*\)\s*$', ''), strpos(regexp_replace(v.display_name, '\s*\(.*\)\s*$', ''), ' ') + 1)), ''))
WHERE v.first_name IS NULL OR v.last_name IS NULL;

-- Trigger di guardia: quando il vendor aggiorna il proprio record (non staff),
-- consenti SOLO i campi anagrafici personali. Blocca cambi su listino,
-- commission, active, zone, partner_di, ecc.
CREATE OR REPLACE FUNCTION public.dottore_vendors_self_field_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_is_staff BOOLEAN;
BEGIN
  v_is_staff :=
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale');

  IF v_is_staff THEN
    RETURN NEW;
  END IF;

  -- Vendor: enforce immutabilità dei campi gestionali
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.default_listino IS DISTINCT FROM OLD.default_listino
     OR NEW.extra_commission_pct IS DISTINCT FROM OLD.extra_commission_pct
     OR NEW.active IS DISTINCT FROM OLD.active
     OR NEW.zone IS DISTINCT FROM OLD.zone
     OR NEW.partner_di IS DISTINCT FROM OLD.partner_di
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.notes IS DISTINCT FROM OLD.notes
  THEN
    RAISE EXCEPTION 'Il vendor può aggiornare solo i propri dati anagrafici (nome, cognome, email, telefono).'
      USING ERRCODE = '42501';
  END IF;

  -- Mantieni display_name coerente: se non passato esplicitamente, ricomponilo
  IF NEW.first_name IS NOT NULL OR NEW.last_name IS NOT NULL THEN
    NEW.display_name := btrim(coalesce(NEW.first_name,'') || ' ' || coalesce(NEW.last_name,''));
    IF NEW.display_name = '' THEN
      NEW.display_name := OLD.display_name;
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_dottore_vendors_self_guard ON public.dottore_vendors;
CREATE TRIGGER trg_dottore_vendors_self_guard
  BEFORE UPDATE ON public.dottore_vendors
  FOR EACH ROW EXECUTE FUNCTION public.dottore_vendors_self_field_guard();

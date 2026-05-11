
-- 1) Add vendor_notes column
ALTER TABLE public.dottore_pratiche
  ADD COLUMN IF NOT EXISTS vendor_notes TEXT;

-- 2) Drop existing UPDATE policy and recreate with broader role coverage
DROP POLICY IF EXISTS "backoffice updates pratiche" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "resp_commerciale updates pratiche" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "vendor updates own pratiche notes" ON public.dottore_pratiche;

-- Admin / backoffice / responsabile commerciale: full update
CREATE POLICY "managers update pratiche"
  ON public.dottore_pratiche FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

-- Vendor: can update own pratica only for vendor_notes (enforced by trigger below)
CREATE POLICY "vendor updates own pratiche notes"
  ON public.dottore_pratiche FOR UPDATE TO authenticated
  USING (vendor_id = auth.uid())
  WITH CHECK (vendor_id = auth.uid());

-- 3) Trigger: when actor is ONLY vendor (not admin/backoffice/resp_commerciale),
--    block changes to all sensitive fields, allow only vendor_notes.
CREATE OR REPLACE FUNCTION public.dottore_pratiche_vendor_field_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_is_manager BOOLEAN;
BEGIN
  v_is_manager :=
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale');

  IF v_is_manager THEN
    RETURN NEW;
  END IF;

  -- Vendor path: enforce immutability of management fields
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.expected_delivery_date IS DISTINCT FROM OLD.expected_delivery_date
     OR NEW.expected_install_date IS DISTINCT FROM OLD.expected_install_date
     OR NEW.actual_install_date IS DISTINCT FROM OLD.actual_install_date
     OR NEW.backoffice_notes IS DISTINCT FROM OLD.backoffice_notes
     OR NEW.internal_notes IS DISTINCT FROM OLD.internal_notes
     OR NEW.assigned_backoffice_id IS DISTINCT FROM OLD.assigned_backoffice_id
     OR NEW.preventivo_id IS DISTINCT FROM OLD.preventivo_id
     OR NEW.vendor_id IS DISTINCT FROM OLD.vendor_id
     OR NEW.prospect_id IS DISTINCT FROM OLD.prospect_id
     OR NEW.numero IS DISTINCT FROM OLD.numero
     OR NEW.status_history IS DISTINCT FROM OLD.status_history
  THEN
    RAISE EXCEPTION 'Il vendor può modificare solo le proprie note. Modifiche bloccate.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_dottore_pratiche_vendor_guard ON public.dottore_pratiche;
CREATE TRIGGER trg_dottore_pratiche_vendor_guard
  BEFORE UPDATE ON public.dottore_pratiche
  FOR EACH ROW EXECUTE FUNCTION public.dottore_pratiche_vendor_field_guard();

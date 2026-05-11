
-- 1) Add manager_user_id to dottore_vendors
ALTER TABLE public.dottore_vendors
  ADD COLUMN IF NOT EXISTS manager_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dottore_vendors_manager_user_id
  ON public.dottore_vendors(manager_user_id, active);

-- 2) Helper functions (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.dottore_is_my_vendor(_vendor_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.dottore_vendors
    WHERE user_id = _vendor_user_id
      AND manager_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.dottore_is_my_pratica(_pratica_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.dottore_pratiche p
    JOIN public.dottore_vendors v ON v.user_id = p.vendor_id
    WHERE p.id = _pratica_id
      AND v.manager_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.dottore_is_my_prospect(_prospect_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.dottore_prospects pr
    JOIN public.dottore_vendors v ON v.id = pr.vendor_id
    WHERE pr.id = _prospect_id
      AND v.manager_user_id = auth.uid()
  );
$$;

-- 3) Trigger: when backoffice creates a vendor, force manager_user_id = caller
CREATE OR REPLACE FUNCTION public.dottore_vendors_assign_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- On INSERT
  IF TG_OP = 'INSERT' THEN
    IF public.has_role(auth.uid(), 'backoffice_dottore') THEN
      -- Force ownership to the caller backoffice; no override allowed
      NEW.manager_user_id := auth.uid();
    END IF;
    RETURN NEW;
  END IF;

  -- On UPDATE: backoffice cannot change manager_user_id of vendor not theirs
  IF TG_OP = 'UPDATE' THEN
    IF public.has_role(auth.uid(), 'backoffice_dottore')
       AND NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'responsabile_commerciale'))
    THEN
      -- Backoffice can only manage their own vendors and cannot reassign
      IF OLD.manager_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Vendor non appartiene al tuo team';
      END IF;
      NEW.manager_user_id := auth.uid();
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dottore_vendors_assign_manager ON public.dottore_vendors;
CREATE TRIGGER trg_dottore_vendors_assign_manager
  BEFORE INSERT OR UPDATE ON public.dottore_vendors
  FOR EACH ROW EXECUTE FUNCTION public.dottore_vendors_assign_manager();

-- 4) Rewrite RLS for dottore_vendors
DROP POLICY IF EXISTS "staff_full_access_dottore_vendors" ON public.dottore_vendors;
DROP POLICY IF EXISTS "vendor_can_view_own_profile" ON public.dottore_vendors;
DROP POLICY IF EXISTS "vendor_can_update_own_profile" ON public.dottore_vendors;

CREATE POLICY "managers_full_access_vendors" ON public.dottore_vendors
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "backoffice_team_vendors_select" ON public.dottore_vendors
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'backoffice_dottore')
    AND (manager_user_id = auth.uid() OR manager_user_id IS NULL)
  );

CREATE POLICY "backoffice_team_vendors_insert" ON public.dottore_vendors
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'backoffice_dottore')
  );

CREATE POLICY "backoffice_team_vendors_update" ON public.dottore_vendors
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'backoffice_dottore')
    AND manager_user_id = auth.uid()
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'backoffice_dottore')
    AND manager_user_id = auth.uid()
  );

CREATE POLICY "vendor_select_own_profile" ON public.dottore_vendors
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "vendor_update_own_profile" ON public.dottore_vendors
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 5) RLS dottore_preventivi — restrict backoffice to own team
DROP POLICY IF EXISTS "vendor sees own preventivi" ON public.dottore_preventivi;
DROP POLICY IF EXISTS "vendor updates own preventivi" ON public.dottore_preventivi;
DROP POLICY IF EXISTS "vendor inserts own preventivi" ON public.dottore_preventivi;
DROP POLICY IF EXISTS "admin deletes preventivi" ON public.dottore_preventivi;
DROP POLICY IF EXISTS "resp_commerciale sees preventivi" ON public.dottore_preventivi;

CREATE POLICY "preventivi_select" ON public.dottore_preventivi
  FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

CREATE POLICY "preventivi_insert_vendor" ON public.dottore_preventivi
  FOR INSERT TO authenticated
  WITH CHECK (vendor_id = auth.uid());

CREATE POLICY "preventivi_insert_backoffice" ON public.dottore_preventivi
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

CREATE POLICY "preventivi_update" ON public.dottore_preventivi
  FOR UPDATE TO authenticated
  USING (
    (vendor_id = auth.uid() AND status IN ('bozza','inviato'))
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

CREATE POLICY "preventivi_delete_admin" ON public.dottore_preventivi
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 6) RLS dottore_pratiche
DROP POLICY IF EXISTS "vendor sees own pratiche" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "vendor updates own pratiche notes" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "managers update pratiche" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "backoffice inserts pratiche" ON public.dottore_pratiche;
DROP POLICY IF EXISTS "resp_commerciale sees pratiche" ON public.dottore_pratiche;

CREATE POLICY "pratiche_select" ON public.dottore_pratiche
  FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

CREATE POLICY "pratiche_insert_managers" ON public.dottore_pratiche
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

CREATE POLICY "pratiche_update" ON public.dottore_pratiche
  FOR UPDATE TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  )
  WITH CHECK (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_vendor(vendor_id)
    )
  );

-- 7) RLS dottore_pratiche_messages
DROP POLICY IF EXISTS "select pratiche messages" ON public.dottore_pratiche_messages;
DROP POLICY IF EXISTS "insert pratiche messages" ON public.dottore_pratiche_messages;

CREATE POLICY "pratiche_msg_select" ON public.dottore_pratiche_messages
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR (
      public.has_role(auth.uid(), 'backoffice_dottore')
      AND public.dottore_is_my_pratica(pratica_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.dottore_pratiche p
      WHERE p.id = pratica_id AND p.vendor_id = auth.uid()
    )
  );

CREATE POLICY "pratiche_msg_insert" ON public.dottore_pratiche_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      (
        author_role = 'backoffice'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'responsabile_commerciale')
          OR (
            public.has_role(auth.uid(), 'backoffice_dottore')
            AND public.dottore_is_my_pratica(pratica_id)
          )
        )
      )
      OR (
        author_role = 'vendor'
        AND EXISTS (
          SELECT 1 FROM public.dottore_pratiche p
          WHERE p.id = pratica_id AND p.vendor_id = auth.uid()
        )
      )
    )
  );

-- 8) RLS dottore_prospects — restrict backoffice
DROP POLICY IF EXISTS "staff_full_access_dottore_prospects" ON public.dottore_prospects;
DROP POLICY IF EXISTS "resp_commerciale sees prospects" ON public.dottore_prospects;

CREATE POLICY "prospects_managers_all" ON public.dottore_prospects
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "prospects_backoffice_team" ON public.dottore_prospects
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'backoffice_dottore')
    AND EXISTS (
      SELECT 1 FROM public.dottore_vendors v
      WHERE v.id = vendor_id AND v.manager_user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'backoffice_dottore')
    AND EXISTS (
      SELECT 1 FROM public.dottore_vendors v
      WHERE v.id = vendor_id AND v.manager_user_id = auth.uid()
    )
  );

CREATE POLICY "prospects_vendor_own" ON public.dottore_prospects
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.dottore_vendors v
      WHERE v.id = vendor_id AND v.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.dottore_vendors v
      WHERE v.id = vendor_id AND v.user_id = auth.uid()
    )
  );

-- 9) Listini: rimuovi accesso a backoffice_dottore
DROP POLICY IF EXISTS "staff_write_rates" ON public.dottore_rental_rates;
DROP POLICY IF EXISTS "authenticated_can_read_rates" ON public.dottore_rental_rates;

CREATE POLICY "rates_managers_write" ON public.dottore_rental_rates
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "rates_read_vendors_and_managers" ON public.dottore_rental_rates
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
    OR public.has_role(auth.uid(), 'vendor_esterno')
  );

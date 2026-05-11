
-- ===========================================
-- HELPER FUNCTIONS for tables without direct company_id
-- ===========================================

-- Function to check if user belongs to company via machine
CREATE OR REPLACE FUNCTION public.user_can_access_machine(_user_id uuid, _machine_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.machines m
    WHERE m.id = _machine_id
      AND public.user_belongs_to_company(_user_id, m.company_id)
  )
$$;

-- Function to check if user belongs to company via opportunity
CREATE OR REPLACE FUNCTION public.user_can_access_opportunity(_user_id uuid, _opportunity_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.sales_opportunities so
    WHERE so.id = _opportunity_id
      AND public.user_belongs_to_company(_user_id, so.company_id)
  )
$$;

-- ===========================================
-- FIX 1: Security Definer View -> Security Invoker
-- ===========================================

DROP VIEW IF EXISTS public.contract_profitability;

CREATE VIEW public.contract_profitability WITH (security_invoker = on) AS
SELECT c.id AS contract_id,
    c.contract_number,
    c.client_id,
    cl.company_name AS client_name,
    c.contract_type,
    c.status,
    c.start_date,
    c.end_date,
    c.monthly_fee,
    c.duration_months,
    (c.monthly_fee * (c.duration_months)::numeric) AS total_fee_revenue,
    COALESCE(( SELECT sum(mr.excess_cost) AS sum
           FROM meter_readings mr
          WHERE ((mr.contract_id = c.id) AND (mr.billed = true))), (0)::numeric) AS total_excess_revenue,
    COALESCE(( SELECT (count(*) * 50)
           FROM tickets t
          WHERE (t.contract_id = c.id)), (0)::bigint) AS estimated_intervention_cost,
    ( SELECT count(*) AS count
           FROM tickets t
          WHERE (t.contract_id = c.id)) AS total_interventions,
    COALESCE(( SELECT sum((mr.delta_bw + mr.delta_color)) AS sum
           FROM meter_readings mr
          WHERE (mr.contract_id = c.id)), (0)::bigint) AS total_copies,
    c.company_id,
    c.created_at
FROM contracts c
LEFT JOIN clients cl ON c.client_id = cl.id;

-- ===========================================
-- FIX 2-4: Restrictive RLS on publicly readable tables
-- ===========================================

-- copy_price_tiers: No company_id, restrict to authenticated
DROP POLICY IF EXISTS "Anyone can view copy price tiers" ON copy_price_tiers;
DROP POLICY IF EXISTS "Authenticated can view copy_price_tiers" ON copy_price_tiers;
CREATE POLICY "Authenticated can view copy_price_tiers"
  ON copy_price_tiers FOR SELECT
  TO authenticated
  USING (true);

-- meter_readings: Uses machine_id -> machines.company_id
DROP POLICY IF EXISTS "Authenticated users can view readings" ON meter_readings;
DROP POLICY IF EXISTS "Company members can view meter_readings" ON meter_readings;
CREATE POLICY "Company members can view meter_readings"
  ON meter_readings FOR SELECT
  TO authenticated
  USING (public.user_can_access_machine(auth.uid(), machine_id));

-- tickets: Has company_id
DROP POLICY IF EXISTS "Authenticated users can view tickets" ON tickets;
DROP POLICY IF EXISTS "Company members can view tickets" ON tickets;
CREATE POLICY "Company members can view tickets"
  ON tickets FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- ===========================================
-- FIX 5: Replace USING(true) with company checks
-- ===========================================

-- company_vehicles
DROP POLICY IF EXISTS "Authenticated users can update company vehicles" ON company_vehicles;
DROP POLICY IF EXISTS "Authenticated users can delete company vehicles" ON company_vehicles;
CREATE POLICY "Company members can update vehicles"
  ON company_vehicles FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete vehicles"
  ON company_vehicles FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- contract_machines
DROP POLICY IF EXISTS "Authenticated users can update contract machines" ON contract_machines;
DROP POLICY IF EXISTS "Authenticated users can delete contract machines" ON contract_machines;
CREATE POLICY "Company members can update contract_machines"
  ON contract_machines FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete contract_machines"
  ON contract_machines FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- contract_service_planning
DROP POLICY IF EXISTS "Authenticated users can update service planning" ON contract_service_planning;
DROP POLICY IF EXISTS "Authenticated users can delete service planning" ON contract_service_planning;
CREATE POLICY "Company members can update service_planning"
  ON contract_service_planning FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete service_planning"
  ON contract_service_planning FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- contract_services
DROP POLICY IF EXISTS "Authenticated users can update contract services" ON contract_services;
DROP POLICY IF EXISTS "Authenticated users can delete contract services" ON contract_services;
CREATE POLICY "Company members can update contract_services"
  ON contract_services FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete contract_services"
  ON contract_services FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- meter_readings UPDATE: Uses machine_id
DROP POLICY IF EXISTS "Authenticated users can update readings" ON meter_readings;
CREATE POLICY "Company members can update meter_readings"
  ON meter_readings FOR UPDATE TO authenticated
  USING (public.user_can_access_machine(auth.uid(), machine_id))
  WITH CHECK (public.user_can_access_machine(auth.uid(), machine_id));

-- opportunity_quotes: Uses opportunity_id
DROP POLICY IF EXISTS "Authenticated users can update opportunity quotes" ON opportunity_quotes;
DROP POLICY IF EXISTS "Authenticated users can delete opportunity quotes" ON opportunity_quotes;
CREATE POLICY "Company members can update opportunity_quotes"
  ON opportunity_quotes FOR UPDATE TO authenticated
  USING (public.user_can_access_opportunity(auth.uid(), opportunity_id))
  WITH CHECK (public.user_can_access_opportunity(auth.uid(), opportunity_id));
CREATE POLICY "Company members can delete opportunity_quotes"
  ON opportunity_quotes FOR DELETE TO authenticated
  USING (public.user_can_access_opportunity(auth.uid(), opportunity_id));

-- rental_quote_items: No company_id, uses quote_id -> allow authenticated
DROP POLICY IF EXISTS "Authenticated users can update rental quote items" ON rental_quote_items;
DROP POLICY IF EXISTS "Authenticated users can delete rental quote items" ON rental_quote_items;
CREATE POLICY "Authenticated can update rental_quote_items"
  ON rental_quote_items FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can delete rental_quote_items"
  ON rental_quote_items FOR DELETE TO authenticated
  USING (true);

-- sales_quote_items: No company_id, uses quote_id -> allow authenticated
DROP POLICY IF EXISTS "Authenticated users can update sales quote items" ON sales_quote_items;
DROP POLICY IF EXISTS "Authenticated users can delete sales quote items" ON sales_quote_items;
CREATE POLICY "Authenticated can update sales_quote_items"
  ON sales_quote_items FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated can delete sales_quote_items"
  ON sales_quote_items FOR DELETE TO authenticated
  USING (true);

-- service_price_lists
DROP POLICY IF EXISTS "Authenticated users can update service price lists" ON service_price_lists;
DROP POLICY IF EXISTS "Authenticated users can delete service price lists" ON service_price_lists;
CREATE POLICY "Company members can update service_price_lists"
  ON service_price_lists FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete service_price_lists"
  ON service_price_lists FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- tickets UPDATE
DROP POLICY IF EXISTS "Authenticated users can update tickets" ON tickets;
CREATE POLICY "Company members can update tickets"
  ON tickets FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- ===========================================
-- FIX 6: Function Search Path Security
-- ===========================================

ALTER FUNCTION public.auto_generate_sales_document_number()
  SET search_path = public;

ALTER FUNCTION public.calculate_cascading_discount(numeric, numeric, numeric, numeric, numeric)
  SET search_path = public;

ALTER FUNCTION public.calculate_sales_line_totals()
  SET search_path = public;

ALTER FUNCTION public.generate_purchase_order_number(uuid)
  SET search_path = public;

ALTER FUNCTION public.generate_sales_document_number(uuid, character varying)
  SET search_path = public;

ALTER FUNCTION public.update_inventory_on_movement()
  SET search_path = public;

ALTER FUNCTION public.update_ledger_on_allocation()
  SET search_path = public;

ALTER FUNCTION public.update_remote_agents_updated_at()
  SET search_path = public;

ALTER FUNCTION public.update_sales_document_totals()
  SET search_path = public;

-- update_updated_at_column if exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
    EXECUTE 'ALTER FUNCTION public.update_updated_at_column() SET search_path = public';
  END IF;
END $$;

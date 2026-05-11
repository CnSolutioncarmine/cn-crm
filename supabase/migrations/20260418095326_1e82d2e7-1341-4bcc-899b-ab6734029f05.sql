DROP POLICY IF EXISTS "Company users can manage deliveries" ON public.agent_supply_deliveries;

CREATE POLICY "Company users can manage deliveries"
ON public.agent_supply_deliveries
FOR ALL
USING (
  company_id IN (
    SELECT (e.company_id)::text
    FROM employees e
    WHERE e.user_id = auth.uid()
  )
)
WITH CHECK (
  company_id IN (
    SELECT (e.company_id)::text
    FROM employees e
    WHERE e.user_id = auth.uid()
  )
);
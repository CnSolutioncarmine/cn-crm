-- Add RLS policy for customer portal users to view their toner orders
CREATE POLICY "Customers can view their own machines toner orders"
ON public.toner_orders
FOR SELECT
USING (
  machine_id IN (
    SELECT m.id FROM machines m
    WHERE m.client_id IN (
      SELECT cu.client_id FROM customer_users cu
      WHERE cu.user_id = auth.uid()
    )
  )
);
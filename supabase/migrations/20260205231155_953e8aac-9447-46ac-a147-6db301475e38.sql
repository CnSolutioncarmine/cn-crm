-- Add RLS policy for customer portal users to view MPS data for their machines
-- Customer users can view MPS device cache for machines belonging to their client

CREATE POLICY "Customers can view their own machines MPS cache"
ON public.mps_device_cache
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
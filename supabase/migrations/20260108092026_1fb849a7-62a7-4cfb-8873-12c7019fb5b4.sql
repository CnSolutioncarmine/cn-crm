-- Allow customers to view meter readings for their machines
CREATE POLICY "Customers can view their meter readings"
ON public.meter_readings FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.machines m
    JOIN public.customer_users cu ON cu.client_id = m.client_id
    WHERE m.id = meter_readings.machine_id
    AND cu.user_id = auth.uid()
  )
);

-- Allow customers to insert meter readings for their machines
CREATE POLICY "Customers can insert meter readings"
ON public.meter_readings FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.machines m
    JOIN public.customer_users cu ON cu.client_id = m.client_id
    WHERE m.id = meter_readings.machine_id
    AND cu.user_id = auth.uid()
  )
);
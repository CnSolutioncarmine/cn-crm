-- Fix RLS for copy_price_tiers (links to copy_counter_groups via counter_group_id)
ALTER TABLE public.copy_price_tiers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view price tiers for their contracts" ON public.copy_price_tiers;
CREATE POLICY "Users can view price tiers for their company"
ON public.copy_price_tiers FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.copy_counter_groups ccg
    WHERE ccg.id = copy_price_tiers.counter_group_id
    AND public.user_belongs_to_company(auth.uid(), ccg.company_id)
  )
);

DROP POLICY IF EXISTS "Users can manage price tiers for their contracts" ON public.copy_price_tiers;
CREATE POLICY "Users can manage price tiers for their company"
ON public.copy_price_tiers FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.copy_counter_groups ccg
    WHERE ccg.id = copy_price_tiers.counter_group_id
    AND public.user_belongs_to_company(auth.uid(), ccg.company_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.copy_counter_groups ccg
    WHERE ccg.id = copy_price_tiers.counter_group_id
    AND public.user_belongs_to_company(auth.uid(), ccg.company_id)
  )
);
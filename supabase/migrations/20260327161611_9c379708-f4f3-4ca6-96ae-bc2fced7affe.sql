
CREATE TABLE public.commission_line_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES public.sales_commissions(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.quote_included_services(id) ON DELETE CASCADE,
  line_index INTEGER NOT NULL DEFAULT 0,
  included BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.commission_line_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage commission line services"
  ON public.commission_line_services
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.sales_commissions sc
      WHERE sc.id = commission_id
      AND sc.company_id IN (
        SELECT company_id FROM public.employees WHERE user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sales_commissions sc
      WHERE sc.id = commission_id
      AND sc.company_id IN (
        SELECT company_id FROM public.employees WHERE user_id = auth.uid()
      )
    )
  );

CREATE INDEX idx_commission_line_services_commission ON public.commission_line_services(commission_id);

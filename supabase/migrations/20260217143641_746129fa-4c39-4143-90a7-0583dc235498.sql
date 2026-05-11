
-- Shipping cost tiers: warehouse_delivery (our purchase cost), customer_delivery (selling price), floor_delivery (weight surcharge)
CREATE TABLE public.ecommerce_shipping_cost_tiers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  tier_type TEXT NOT NULL CHECK (tier_type IN ('warehouse_delivery', 'customer_delivery', 'floor_delivery')),
  min_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_value NUMERIC(10,2),
  cost NUMERIC(10,2) NOT NULL,
  label TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ecommerce_shipping_cost_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view shipping tiers for their company"
  ON public.ecommerce_shipping_cost_tiers FOR SELECT
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can manage shipping tiers for their company"
  ON public.ecommerce_shipping_cost_tiers FOR ALL
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Insert initial data from Desktoo PDF
-- Consegna al Magazzino (our purchase costs by order amount)
INSERT INTO public.ecommerce_shipping_cost_tiers (company_id, tier_type, min_value, max_value, cost, label, sort_order)
VALUES
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'warehouse_delivery', 0, 99.99, 7.00, 'Ordine < €100', 1),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'warehouse_delivery', 100, 128.99, 4.90, 'Ordine €100-€129', 2),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'warehouse_delivery', 129, NULL, 3.90, 'Ordine > €129', 3);

-- Consegna al Cliente Finale (selling price by order amount)
INSERT INTO public.ecommerce_shipping_cost_tiers (company_id, tier_type, min_value, max_value, cost, label, sort_order)
VALUES
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'customer_delivery', 0, 49.99, 7.00, 'Ordine < €50', 1),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'customer_delivery', 50, 74.99, 6.50, 'Ordine €50-€75', 2),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'customer_delivery', 75, NULL, 5.50, 'Ordine > €75', 3);

-- Consegna al Piano (weight-based surcharge)
INSERT INTO public.ecommerce_shipping_cost_tiers (company_id, tier_type, min_value, max_value, cost, label, sort_order)
VALUES
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 0, 20, 1.00, '0-20 kg', 1),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 20, 50, 2.50, '20-50 kg', 2),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 50, 100, 7.90, '50-100 kg', 3),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 100, 150, 12.00, '100-150 kg', 4),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 150, 200, 16.00, '150-200 kg', 5),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 200, 300, 22.00, '200-300 kg', 6),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 300, 400, 30.00, '300-400 kg', 7),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 400, 500, 38.00, '400-500 kg', 8),
  ('aaf43813-6d3c-471f-abe2-eeb95dd743aa', 'floor_delivery', 500, NULL, 50.00, 'Oltre 500 kg', 9);

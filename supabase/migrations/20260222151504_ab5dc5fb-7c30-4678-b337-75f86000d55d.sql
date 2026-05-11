
ALTER TABLE public.service_price_lists 
ADD COLUMN billing_rounding text NOT NULL DEFAULT 'exact' 
CHECK (billing_rounding IN ('exact', 'hour_fraction', 'half_hour'));

COMMENT ON COLUMN public.service_price_lists.billing_rounding IS 'Rounding mode: exact (no rounding), hour_fraction (round up to next hour), half_hour (round up to next 30min)';

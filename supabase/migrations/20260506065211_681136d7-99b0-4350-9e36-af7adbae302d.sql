ALTER TABLE public.mps_device_cache
  ADD COLUMN IF NOT EXISTS waste_toner_pn text,
  ADD COLUMN IF NOT EXISTS waste_toner_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS toner_black_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS toner_cyan_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS toner_magenta_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS toner_yellow_expiry timestamptz,
  ADD COLUMN IF NOT EXISTS mps_shipments jsonb;
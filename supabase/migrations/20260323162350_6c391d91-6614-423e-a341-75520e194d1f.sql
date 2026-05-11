ALTER TABLE public.ecommerce_settings
  ADD COLUMN IF NOT EXISTS fb_pixel_id TEXT,
  ADD COLUMN IF NOT EXISTS fb_access_token TEXT,
  ADD COLUMN IF NOT EXISTS tiktok_pixel_id TEXT,
  ADD COLUMN IF NOT EXISTS tiktok_access_token TEXT,
  ADD COLUMN IF NOT EXISTS feed_enabled BOOLEAN NOT NULL DEFAULT false;
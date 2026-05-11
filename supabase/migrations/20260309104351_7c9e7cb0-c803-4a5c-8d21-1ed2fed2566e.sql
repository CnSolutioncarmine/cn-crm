
-- Add new columns to dpi_types for broader equipment tracking
ALTER TABLE public.dpi_types
  ADD COLUMN IF NOT EXISTS brand TEXT,
  ADD COLUMN IF NOT EXISTS model TEXT,
  ADD COLUMN IF NOT EXISTS sku TEXT,
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS default_condition TEXT DEFAULT 'nuovo',
  ADD COLUMN IF NOT EXISTS requires_serial BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS description TEXT;

-- Add new columns to dpi_assignments for serial/asset tracking
ALTER TABLE public.dpi_assignments
  ADD COLUMN IF NOT EXISTS serial_number TEXT,
  ADD COLUMN IF NOT EXISTS asset_tag TEXT,
  ADD COLUMN IF NOT EXISTS condition TEXT DEFAULT 'nuovo',
  ADD COLUMN IF NOT EXISTS return_date TEXT,
  ADD COLUMN IF NOT EXISTS return_notes TEXT;

-- Add urgency and preferred_size to dpi_requests
ALTER TABLE public.dpi_requests
  ADD COLUMN IF NOT EXISTS urgency TEXT DEFAULT 'normale',
  ADD COLUMN IF NOT EXISTS preferred_size TEXT;

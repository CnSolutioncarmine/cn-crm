
ALTER TABLE public.meter_readings 
  ADD COLUMN is_test_reading boolean NOT NULL DEFAULT false,
  ADD COLUMN test_copies_bw integer NOT NULL DEFAULT 0,
  ADD COLUMN test_copies_color integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.meter_readings.is_test_reading IS 'Whether this reading includes test copies (scatti prova)';
COMMENT ON COLUMN public.meter_readings.test_copies_bw IS 'Number of B/W test copies to exclude from billing';
COMMENT ON COLUMN public.meter_readings.test_copies_color IS 'Number of color test copies to exclude from billing';

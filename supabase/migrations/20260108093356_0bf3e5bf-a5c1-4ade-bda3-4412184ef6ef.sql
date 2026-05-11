-- Add reading_at to store exact date+time of meter reading
ALTER TABLE public.meter_readings
ADD COLUMN IF NOT EXISTS reading_at TIMESTAMPTZ;

-- Backfill reading_at from reading_date when missing (midnight local/UTC)
UPDATE public.meter_readings
SET reading_at = reading_date::timestamptz
WHERE reading_at IS NULL;

-- Ensure future inserts have a default
ALTER TABLE public.meter_readings
ALTER COLUMN reading_at SET DEFAULT now();

-- Optional index for faster ordering/filtering per machine
CREATE INDEX IF NOT EXISTS idx_meter_readings_machine_reading_at
ON public.meter_readings (machine_id, reading_at DESC);

-- Validation: readings cannot go backwards for a machine
CREATE OR REPLACE FUNCTION public.validate_meter_reading_monotonic()
RETURNS TRIGGER AS $$
DECLARE
  prev_bw integer;
  prev_color integer;
BEGIN
  -- Get latest existing reading for the machine excluding current row (for updates)
  SELECT mr.counter_bw, COALESCE(mr.counter_color, 0)
  INTO prev_bw, prev_color
  FROM public.meter_readings mr
  WHERE mr.machine_id = NEW.machine_id
    AND mr.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000')
  ORDER BY mr.reading_at DESC NULLS LAST, mr.created_at DESC
  LIMIT 1;

  IF prev_bw IS NOT NULL AND NEW.counter_bw < prev_bw THEN
    RAISE EXCEPTION 'Counter BW cannot be lower than previous reading (% < %)', NEW.counter_bw, prev_bw;
  END IF;

  IF prev_color IS NOT NULL AND COALESCE(NEW.counter_color, 0) < prev_color THEN
    RAISE EXCEPTION 'Counter color cannot be lower than previous reading (% < %)', COALESCE(NEW.counter_color, 0), prev_color;
  END IF;

  -- Ensure reading_at exists
  IF NEW.reading_at IS NULL THEN
    NEW.reading_at := now();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_validate_meter_reading_monotonic ON public.meter_readings;
CREATE TRIGGER trg_validate_meter_reading_monotonic
BEFORE INSERT OR UPDATE ON public.meter_readings
FOR EACH ROW
EXECUTE FUNCTION public.validate_meter_reading_monotonic();

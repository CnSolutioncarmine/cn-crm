-- Fix monotonic validation to allow inserting historical readings (e.g. installation baseline)
CREATE OR REPLACE FUNCTION public.validate_meter_reading_monotonic()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  prev_bw integer;
  prev_color integer;
  next_bw integer;
  next_color integer;
  effective_reading_at timestamptz;
BEGIN
  -- Ensure reading_at exists first
  IF NEW.reading_at IS NULL THEN
    NEW.reading_at := now();
  END IF;

  effective_reading_at := NEW.reading_at;

  -- Previous reading (chronologically)
  SELECT mr.counter_bw, COALESCE(mr.counter_color, 0)
  INTO prev_bw, prev_color
  FROM public.meter_readings mr
  WHERE mr.machine_id = NEW.machine_id
    AND mr.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000')
    AND COALESCE(mr.reading_at, mr.created_at) <= effective_reading_at
  ORDER BY COALESCE(mr.reading_at, mr.created_at) DESC, mr.created_at DESC
  LIMIT 1;

  -- Next reading (chronologically)
  SELECT mr.counter_bw, COALESCE(mr.counter_color, 0)
  INTO next_bw, next_color
  FROM public.meter_readings mr
  WHERE mr.machine_id = NEW.machine_id
    AND mr.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000')
    AND COALESCE(mr.reading_at, mr.created_at) >= effective_reading_at
  ORDER BY COALESCE(mr.reading_at, mr.created_at) ASC, mr.created_at ASC
  LIMIT 1;

  -- Must not go below previous
  IF prev_bw IS NOT NULL AND NEW.counter_bw < prev_bw THEN
    RAISE EXCEPTION 'Counter BW cannot be lower than previous reading (% < %)', NEW.counter_bw, prev_bw;
  END IF;

  IF prev_color IS NOT NULL AND COALESCE(NEW.counter_color, 0) < prev_color THEN
    RAISE EXCEPTION 'Counter color cannot be lower than previous reading (% < %)', COALESCE(NEW.counter_color, 0), prev_color;
  END IF;

  -- Must not exceed next (when inserting in the past)
  IF next_bw IS NOT NULL AND NEW.counter_bw > next_bw THEN
    RAISE EXCEPTION 'Counter BW cannot be higher than next reading (% > %)', NEW.counter_bw, next_bw;
  END IF;

  IF next_color IS NOT NULL AND COALESCE(NEW.counter_color, 0) > next_color THEN
    RAISE EXCEPTION 'Counter color cannot be higher than next reading (% > %)', COALESCE(NEW.counter_color, 0), next_color;
  END IF;

  RETURN NEW;
END;
$$;
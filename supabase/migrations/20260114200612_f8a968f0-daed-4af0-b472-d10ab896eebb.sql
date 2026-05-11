-- Add distance tracking fields to intervention_sessions
ALTER TABLE public.intervention_sessions
ADD COLUMN IF NOT EXISTS actual_distance_km NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS estimated_distance_km NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS distance_variance_km NUMERIC(10,2),
ADD COLUMN IF NOT EXISTS travel_duration_minutes INTEGER;

-- Add comment for documentation
COMMENT ON COLUMN public.intervention_sessions.actual_distance_km IS 'Real distance traveled based on GPS coordinates';
COMMENT ON COLUMN public.intervention_sessions.estimated_distance_km IS 'Estimated distance from company HQ to client location';
COMMENT ON COLUMN public.intervention_sessions.distance_variance_km IS 'Difference between actual and estimated distance';
COMMENT ON COLUMN public.intervention_sessions.travel_duration_minutes IS 'Actual travel duration in minutes';
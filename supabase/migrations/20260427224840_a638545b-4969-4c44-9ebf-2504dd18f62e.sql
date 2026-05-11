ALTER TABLE public.intervention_sessions
ADD COLUMN IF NOT EXISTS geofence_arrival_at TIMESTAMPTZ;

COMMENT ON COLUMN public.intervention_sessions.geofence_arrival_at IS 'Timestamp UTC del primo ingresso del tecnico nel geofence cliente (100m). Può essere precedente a started_at se il tecnico ha tardato ad avviare manualmente l''intervento.';

CREATE INDEX IF NOT EXISTS idx_intervention_sessions_geofence_arrival
ON public.intervention_sessions(geofence_arrival_at)
WHERE geofence_arrival_at IS NOT NULL;
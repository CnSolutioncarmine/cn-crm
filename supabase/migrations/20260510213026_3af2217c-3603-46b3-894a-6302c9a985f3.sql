-- =====================================================================
-- Native push tokens (FCM/APNs) per app tecnico Capacitor
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.device_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  device_model TEXT,
  app_version TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, token)
);

CREATE INDEX IF NOT EXISTS idx_device_push_tokens_user
  ON public.device_push_tokens(user_id) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_device_push_tokens_token
  ON public.device_push_tokens(token);

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own device tokens"
  ON public.device_push_tokens FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view tokens in their company"
  ON public.device_push_tokens FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_tecnico')
  );

CREATE TRIGGER trg_device_push_tokens_updated_at
  BEFORE UPDATE ON public.device_push_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================================
-- Ticket geofences
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.ticket_geofences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  radius_m INTEGER NOT NULL DEFAULT 50 CHECK (radius_m BETWEEN 20 AND 500),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'triggered', 'completed', 'cancelled')),
  registered_at TIMESTAMPTZ,
  triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ticket_id, technician_id)
);

CREATE INDEX IF NOT EXISTS idx_ticket_geofences_technician_active
  ON public.ticket_geofences(technician_id, status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_ticket_geofences_ticket
  ON public.ticket_geofences(ticket_id);

ALTER TABLE public.ticket_geofences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Technicians see and manage their own geofences"
  ON public.ticket_geofences FOR ALL TO authenticated
  USING (auth.uid() = technician_id) WITH CHECK (auth.uid() = technician_id);

CREATE POLICY "Admins/managers view all geofences"
  ON public.ticket_geofences FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_tecnico')
  );

CREATE TRIGGER trg_ticket_geofences_updated_at
  BEFORE UPDATE ON public.ticket_geofences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================================
-- Storico eventi geofence
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.geofence_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  technician_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  geofence_id UUID REFERENCES public.ticket_geofences(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('enter', 'exit', 'dwell')),
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  accuracy_m NUMERIC(8, 2),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_geofence_events_technician_time
  ON public.geofence_events(technician_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_geofence_events_ticket
  ON public.geofence_events(ticket_id);

ALTER TABLE public.geofence_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Technicians insert/view their own events"
  ON public.geofence_events FOR ALL TO authenticated
  USING (auth.uid() = technician_id) WITH CHECK (auth.uid() = technician_id);

CREATE POLICY "Admins/managers view all events"
  ON public.geofence_events FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'responsabile_tecnico')
  );

-- =====================================================================
-- Colonne aggiuntive
-- =====================================================================
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS geofence_radius_m INTEGER DEFAULT 50
    CHECK (geofence_radius_m IS NULL OR geofence_radius_m BETWEEN 20 AND 500);

ALTER TABLE public.client_locations
  ADD COLUMN IF NOT EXISTS geocoded_at TIMESTAMPTZ;

-- =====================================================================
-- Helper: coords cliente per un ticket
-- =====================================================================
CREATE OR REPLACE FUNCTION public.get_ticket_client_coords(p_ticket_id UUID)
RETURNS TABLE (
  ticket_id UUID,
  client_id UUID,
  client_location_id UUID,
  address TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  needs_geocoding BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    t.id AS ticket_id,
    t.client_id,
    t.client_location_id,
    COALESCE(cl.address, c.installation_address, c.legal_address)::TEXT AS address,
    COALESCE(cl.latitude::NUMERIC, t.client_latitude) AS latitude,
    COALESCE(cl.longitude::NUMERIC, t.client_longitude) AS longitude,
    (
      COALESCE(cl.latitude::NUMERIC, t.client_latitude) IS NULL
      OR COALESCE(cl.longitude::NUMERIC, t.client_longitude) IS NULL
    ) AS needs_geocoding
  FROM public.tickets t
  LEFT JOIN public.client_locations cl ON cl.id = t.client_location_id
  LEFT JOIN public.clients c ON c.id = t.client_id
  WHERE t.id = p_ticket_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_ticket_client_coords(UUID) TO authenticated;
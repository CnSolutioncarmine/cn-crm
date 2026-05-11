-- Fase 6: Note vocali per dispositivo
CREATE TABLE IF NOT EXISTS public.device_voice_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mps_device_id text NOT NULL,
  serial_number text,
  company_id uuid,
  created_by uuid NOT NULL,
  created_by_name text,
  audio_url text NOT NULL,
  duration_seconds integer,
  transcription text,
  note_type text DEFAULT 'general' CHECK (note_type IN ('general','intervention','warning','tip')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_voice_notes_device ON public.device_voice_notes(mps_device_id);
CREATE INDEX IF NOT EXISTS idx_device_voice_notes_company ON public.device_voice_notes(company_id);

ALTER TABLE public.device_voice_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "voice_notes_company_select"
ON public.device_voice_notes FOR SELECT
TO authenticated
USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "voice_notes_company_insert"
ON public.device_voice_notes FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid() AND (company_id IS NULL OR public.user_belongs_to_company(company_id)));

CREATE POLICY "voice_notes_owner_delete"
ON public.device_voice_notes FOR DELETE
TO authenticated
USING (created_by = auth.uid() OR public.user_belongs_to_company(company_id));

-- Log accesso AR pubblico (audit per le scansioni QR esterne)
CREATE TABLE IF NOT EXISTS public.device_ar_access_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mps_device_id text NOT NULL,
  accessed_at timestamptz NOT NULL DEFAULT now(),
  user_agent text,
  ip_address text
);

CREATE INDEX IF NOT EXISTS idx_ar_access_device ON public.device_ar_access_log(mps_device_id);

ALTER TABLE public.device_ar_access_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ar_log_public_insert"
ON public.device_ar_access_log FOR INSERT
TO anon, authenticated
WITH CHECK (true);

CREATE POLICY "ar_log_authenticated_select"
ON public.device_ar_access_log FOR SELECT
TO authenticated
USING (true);
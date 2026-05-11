CREATE TABLE IF NOT EXISTS public.tecnico_user_preferences (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  tour_completed_at timestamptz,
  tour_skipped boolean NOT NULL DEFAULT false,
  tour_version text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tecnico_user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own tecnico prefs"
  ON public.tecnico_user_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own tecnico prefs"
  ON public.tecnico_user_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own tecnico prefs"
  ON public.tecnico_user_preferences FOR UPDATE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_tecnico_user_preferences_updated_at
  BEFORE UPDATE ON public.tecnico_user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
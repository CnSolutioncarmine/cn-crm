
-- Device user preferences (pin + sticky note)
CREATE TABLE IF NOT EXISTS public.device_user_preferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mps_device_id TEXT NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  sticky_note TEXT,
  sticky_note_color TEXT DEFAULT 'yellow',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, mps_device_id)
);

CREATE INDEX IF NOT EXISTS idx_dup_user_pinned ON public.device_user_preferences(user_id, is_pinned) WHERE is_pinned = true;
CREATE INDEX IF NOT EXISTS idx_dup_device ON public.device_user_preferences(mps_device_id);

ALTER TABLE public.device_user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own device prefs"
  ON public.device_user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins view all device prefs"
  ON public.device_user_preferences FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Device chart bookmarks
CREATE TABLE IF NOT EXISTS public.device_chart_bookmarks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mps_device_id TEXT NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  bookmark_date TIMESTAMPTZ NOT NULL,
  label TEXT NOT NULL,
  color TEXT DEFAULT 'blue',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dcb_device_date ON public.device_chart_bookmarks(mps_device_id, bookmark_date DESC);

ALTER TABLE public.device_chart_bookmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own bookmarks"
  ON public.device_chart_bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Company members view bookmarks"
  ON public.device_chart_bookmarks FOR SELECT
  USING (company_id IS NULL OR user_belongs_to_company(company_id));

-- Trigger for updated_at on device_user_preferences
CREATE OR REPLACE FUNCTION public.update_dup_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dup_updated_at ON public.device_user_preferences;
CREATE TRIGGER trg_dup_updated_at
  BEFORE UPDATE ON public.device_user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_dup_updated_at();

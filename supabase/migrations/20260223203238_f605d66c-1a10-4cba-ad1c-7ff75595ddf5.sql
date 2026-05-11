
-- ============================================
-- Feature 1: Travel Timer - Add columns to intervention_sessions
-- ============================================
ALTER TABLE public.intervention_sessions 
  ADD COLUMN IF NOT EXISTS travel_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS travel_ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS travel_distance_km numeric,
  ADD COLUMN IF NOT EXISTS work_duration_minutes integer;

-- ============================================
-- Feature 4: Push Notifications - Create push_subscriptions table
-- ============================================
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  p256dh text,
  auth text,
  device_info jsonb,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(endpoint)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own push subscriptions"
  ON public.push_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own push subscriptions"
  ON public.push_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own push subscriptions"
  ON public.push_subscriptions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own push subscriptions"
  ON public.push_subscriptions FOR DELETE
  USING (auth.uid() = user_id);

-- Service role can read all subscriptions (for edge function)
CREATE POLICY "Service role can read all push subscriptions"
  ON public.push_subscriptions FOR SELECT
  USING (true);

-- ============================================
-- Feature 5: Guided Photo Report - Create tables
-- ============================================
CREATE TABLE IF NOT EXISTS public.photo_report_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid REFERENCES public.companies(id),
  intervention_type text NOT NULL,
  name text NOT NULL,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.photo_report_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view photo report templates for their company"
  ON public.photo_report_templates FOR SELECT
  USING (
    company_id IS NULL 
    OR public.user_belongs_to_company(auth.uid(), company_id)
  );

CREATE POLICY "Admins can manage photo report templates"
  ON public.photo_report_templates FOR ALL
  USING (
    public.is_admin(auth.uid()) 
    OR public.user_belongs_to_company(auth.uid(), company_id)
  );

CREATE TABLE IF NOT EXISTS public.photo_report_entries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.intervention_sessions(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.photo_report_templates(id),
  step_index integer NOT NULL,
  step_label text NOT NULL,
  photo_url text NOT NULL,
  notes text,
  taken_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.photo_report_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view photo report entries for their sessions"
  ON public.photo_report_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.intervention_sessions s 
      WHERE s.id = session_id 
      AND public.user_belongs_to_company(auth.uid(), s.company_id)
    )
  );

CREATE POLICY "Users can insert photo report entries"
  ON public.photo_report_entries FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.intervention_sessions s 
      WHERE s.id = session_id 
      AND public.user_belongs_to_company(auth.uid(), s.company_id)
    )
  );

CREATE POLICY "Users can update their photo report entries"
  ON public.photo_report_entries FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.intervention_sessions s 
      WHERE s.id = session_id 
      AND public.user_belongs_to_company(auth.uid(), s.company_id)
    )
  );

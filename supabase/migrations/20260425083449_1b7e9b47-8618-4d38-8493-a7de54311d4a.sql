ALTER TABLE public.tecnico_app_feedback DROP CONSTRAINT IF EXISTS tecnico_app_feedback_category_check;
ALTER TABLE public.tecnico_app_feedback ADD CONSTRAINT tecnico_app_feedback_category_check
  CHECK (category = ANY (ARRAY['bug'::text, 'idea'::text, 'frustration'::text, 'praise'::text, 'weekly_summary'::text]));
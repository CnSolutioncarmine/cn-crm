
-- ============================================================
-- JARVIS LEARNING SYSTEM
-- ============================================================

-- 1. Estensioni a jarvis_conversations
ALTER TABLE public.jarvis_conversations
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS last_message_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_jarvis_conv_user_active
  ON public.jarvis_conversations (user_id, last_message_at DESC NULLS LAST)
  WHERE archived = false;

-- 2. Memorie di lungo termine
CREATE TABLE IF NOT EXISTS public.jarvis_user_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  company_id uuid,
  kind text NOT NULL CHECK (kind IN ('fact','preference','client_note','workflow')),
  subject text,
  content text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  confidence numeric NOT NULL DEFAULT 0.7 CHECK (confidence >= 0 AND confidence <= 1),
  source_message_id uuid REFERENCES public.jarvis_messages(id) ON DELETE SET NULL,
  use_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('italian', coalesce(subject,'')), 'A') ||
    setweight(to_tsvector('italian', coalesce(content,'')), 'B')
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_jarvis_mem_user ON public.jarvis_user_memory (user_id, pinned DESC, last_used_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_jarvis_mem_search ON public.jarvis_user_memory USING gin (search_vector);
CREATE INDEX IF NOT EXISTS idx_jarvis_mem_kind ON public.jarvis_user_memory (user_id, kind);

ALTER TABLE public.jarvis_user_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_mem_owner_all" ON public.jarvis_user_memory
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_jarvis_mem_upd BEFORE UPDATE ON public.jarvis_user_memory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Feedback su risposte
CREATE TABLE IF NOT EXISTS public.jarvis_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.jarvis_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  rating text NOT NULL CHECK (rating IN ('up','down')),
  correction text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_jarvis_feedback_msg_user
  ON public.jarvis_feedback (message_id, user_id);
CREATE INDEX IF NOT EXISTS idx_jarvis_feedback_user ON public.jarvis_feedback (user_id, created_at DESC);

ALTER TABLE public.jarvis_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_feedback_owner_all" ON public.jarvis_feedback
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. Tracking KB hits per analytics
CREATE TABLE IF NOT EXISTS public.jarvis_kb_hits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid REFERENCES public.jarvis_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  solution_id uuid REFERENCES public.ai_learned_solutions(id) ON DELETE CASCADE,
  score numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jarvis_kb_hits_user ON public.jarvis_kb_hits (user_id, created_at DESC);

ALTER TABLE public.jarvis_kb_hits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_kb_hits_owner_select" ON public.jarvis_kb_hits
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "jarvis_kb_hits_owner_insert" ON public.jarvis_kb_hits
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- 5. Helper: cerca memorie rilevanti
CREATE OR REPLACE FUNCTION public.jarvis_search_memories(
  _user_id uuid,
  _query text,
  _limit integer DEFAULT 5
)
RETURNS TABLE (
  id uuid, kind text, subject text, content text, pinned boolean, confidence numeric, score real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH q AS (
    SELECT websearch_to_tsquery('italian', coalesce(_query, '')) AS tsq
  )
  SELECT m.id, m.kind, m.subject, m.content, m.pinned, m.confidence,
         CASE WHEN (SELECT tsq FROM q) IS NULL OR (SELECT tsq::text FROM q) = '' THEN 0
              ELSE ts_rank_cd(m.search_vector, (SELECT tsq FROM q)) END AS score
  FROM public.jarvis_user_memory m
  WHERE m.user_id = _user_id
    AND (
      m.pinned = true
      OR (SELECT tsq FROM q) IS NULL
      OR m.search_vector @@ (SELECT tsq FROM q)
    )
  ORDER BY m.pinned DESC, score DESC NULLS LAST, m.confidence DESC, m.last_used_at DESC NULLS LAST
  LIMIT greatest(1, least(coalesce(_limit, 5), 20));
$$;

-- 6. Helper: cerca KB rilevante
CREATE OR REPLACE FUNCTION public.jarvis_search_kb(
  _user_id uuid,
  _query text,
  _limit integer DEFAULT 3
)
RETURNS TABLE (
  id uuid, machine_brand text, machine_model text, problem_description text,
  solution_summary text, success_count integer, failure_count integer,
  is_verified boolean, confidence_score numeric, score real
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH q AS (
    SELECT websearch_to_tsquery('italian', coalesce(_query, '')) AS tsq
  ),
  user_company AS (
    SELECT cm.company_id FROM public.company_memberships cm WHERE cm.user_id = _user_id
  )
  SELECT s.id, s.machine_brand, s.machine_model, s.problem_description,
         s.solution_summary, s.success_count, s.failure_count, s.is_verified, s.confidence_score,
         ts_rank_cd(s.search_vector, (SELECT tsq FROM q)) AS score
  FROM public.ai_learned_solutions s
  WHERE (SELECT tsq FROM q) IS NOT NULL
    AND s.search_vector @@ (SELECT tsq FROM q)
    AND (s.company_id IS NULL OR s.company_id IN (SELECT company_id FROM user_company))
    AND (s.is_verified = true OR s.confidence_score >= 0.7)
    AND s.review_status <> 'rejected'
  ORDER BY score DESC, s.success_count DESC
  LIMIT greatest(1, least(coalesce(_limit, 3), 10));
$$;

-- 7. Trigger: auto-memoria su 3 rifiuti consecutivi della stessa azione
CREATE OR REPLACE FUNCTION public.jarvis_action_outcome_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recent_rejections integer;
  pref_text text;
BEGIN
  IF NEW.status = 'rejected' AND (OLD.status IS DISTINCT FROM NEW.status) THEN
    SELECT count(*) INTO recent_rejections
    FROM public.jarvis_action_log
    WHERE user_id = NEW.user_id
      AND action_type = NEW.action_type
      AND status = 'rejected'
      AND created_at > now() - interval '30 days';

    IF recent_rejections >= 3 THEN
      pref_text := format(
        'L''utente ha rifiutato la proposta "%s" per %s volte negli ultimi 30 giorni. Evitare di proporla automaticamente; chiedere prima.',
        NEW.action_type, recent_rejections
      );
      INSERT INTO public.jarvis_user_memory (user_id, kind, subject, content, pinned, confidence)
      SELECT NEW.user_id, 'preference', NEW.action_type, pref_text, true, 0.9
      WHERE NOT EXISTS (
        SELECT 1 FROM public.jarvis_user_memory
        WHERE user_id = NEW.user_id AND kind = 'preference' AND subject = NEW.action_type
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_jarvis_action_outcome ON public.jarvis_action_log;
CREATE TRIGGER trg_jarvis_action_outcome
  AFTER UPDATE ON public.jarvis_action_log
  FOR EACH ROW EXECUTE FUNCTION public.jarvis_action_outcome_trigger();

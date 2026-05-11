-- Phase 3: pgvector for deep RAG
CREATE EXTENSION IF NOT EXISTS vector;

-- Knowledge chunks (contracts, MIF, tickets, KB, manuals) embedded
CREATE TABLE IF NOT EXISTS public.jarvis_knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type TEXT NOT NULL, -- 'kb' | 'contract' | 'mif' | 'ticket' | 'manual' | 'procedure' | 'client_note'
  source_id UUID,
  source_label TEXT,
  source_url TEXT,
  company_id UUID,
  client_id UUID,
  content TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  embedding vector(1536),
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS jarvis_chunks_hash_idx ON public.jarvis_knowledge_chunks(source_type, source_id, content_hash);
CREATE INDEX IF NOT EXISTS jarvis_chunks_company_idx ON public.jarvis_knowledge_chunks(company_id);
CREATE INDEX IF NOT EXISTS jarvis_chunks_client_idx ON public.jarvis_knowledge_chunks(client_id);
CREATE INDEX IF NOT EXISTS jarvis_chunks_embedding_idx ON public.jarvis_knowledge_chunks USING hnsw (embedding vector_cosine_ops);

ALTER TABLE public.jarvis_knowledge_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chunks readable by company members"
  ON public.jarvis_knowledge_chunks FOR SELECT
  USING (company_id IS NULL OR public.user_belongs_to_company(company_id));

CREATE POLICY "Chunks insertable by service role only"
  ON public.jarvis_knowledge_chunks FOR INSERT
  WITH CHECK (false);

-- RPC for vector search filtered by company
CREATE OR REPLACE FUNCTION public.jarvis_search_chunks(
  _user_id UUID,
  _query_embedding vector(1536),
  _limit INT DEFAULT 6
)
RETURNS TABLE (
  id UUID,
  source_type TEXT,
  source_id UUID,
  source_label TEXT,
  source_url TEXT,
  content TEXT,
  similarity FLOAT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.source_type, c.source_id, c.source_label, c.source_url, c.content,
         1 - (c.embedding <=> _query_embedding) AS similarity
  FROM public.jarvis_knowledge_chunks c
  LEFT JOIN public.employees e ON e.user_id = _user_id
  WHERE c.embedding IS NOT NULL
    AND (c.company_id IS NULL OR c.company_id = e.company_id)
  ORDER BY c.embedding <=> _query_embedding
  LIMIT GREATEST(_limit, 1)
$$;

-- Phase 5: Eval gold questions
CREATE TABLE IF NOT EXISTS public.jarvis_eval_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  question TEXT NOT NULL,
  expected_answer TEXT,
  expected_tools TEXT[] DEFAULT '{}',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.jarvis_eval_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID REFERENCES public.jarvis_eval_questions(id) ON DELETE CASCADE,
  run_batch_id UUID NOT NULL,
  model TEXT NOT NULL,
  answer TEXT,
  score INT, -- 0..100
  judge_notes TEXT,
  tools_used TEXT[] DEFAULT '{}',
  latency_ms INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.jarvis_eval_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jarvis_eval_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Eval questions readable by authenticated"
  ON public.jarvis_eval_questions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Eval questions admin write"
  ON public.jarvis_eval_questions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Eval runs readable by authenticated"
  ON public.jarvis_eval_runs FOR SELECT TO authenticated USING (true);

-- Phase 5: Rate limit (60 msg/h per utente)
CREATE OR REPLACE FUNCTION public.jarvis_check_rate_limit(_user_id UUID, _max_per_hour INT DEFAULT 60)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*) < _max_per_hour
  FROM public.jarvis_audit
  WHERE user_id = _user_id
    AND created_at > now() - interval '1 hour'
$$;

-- Trigger updated_at on chunks
CREATE TRIGGER set_jarvis_chunks_updated_at
  BEFORE UPDATE ON public.jarvis_knowledge_chunks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Cron: index content nightly at 03:00
SELECT cron.schedule(
  'jarvis-index-content-nightly',
  '0 3 * * *',
  $$
  SELECT net.http_post(
    url := 'https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/jarvis-index-content',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM"}'::jsonb,
    body := '{}'::jsonb
  ) AS request_id;
  $$
);

-- Cron: weekly evals every Monday 04:00
SELECT cron.schedule(
  'jarvis-eval-weekly',
  '0 4 * * 1',
  $$
  SELECT net.http_post(
    url := 'https://rfkvdqxtgozshtmypwis.supabase.co/functions/v1/jarvis-eval',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM"}'::jsonb,
    body := '{}'::jsonb
  ) AS request_id;
  $$
);

-- Seed 10 gold questions (start small)
INSERT INTO public.jarvis_eval_questions (category, question, expected_tools) VALUES
  ('clienti', 'Cerca il cliente Rossi e mostrami lo storico ticket', ARRAY['search_clients','get_client_tickets']),
  ('clienti', 'Quali macchine ha installate il cliente Bianchi?', ARRAY['search_clients','get_client_machines']),
  ('preventivi', 'Suggerisci una stampante A4 colore per 5000 copie/mese', ARRAY['recommend_printer']),
  ('preventivi', 'Prepara una bozza di preventivo noleggio per cliente test', ARRAY['draft_quote']),
  ('tecnico', 'Come si sostituisce il fuser di una Kyocera C7990?', ARRAY['search_knowledge']),
  ('tecnico', 'Cerca procedure per errore C2557', ARRAY['search_procedures']),
  ('cura', 'Avvia checklist Metodo CURA per manutenzione preventiva', ARRAY['start_cura_checklist']),
  ('email', 'Scrivi un email di sollecito per un preventivo inviato 10 giorni fa', ARRAY['draft_email']),
  ('memoria', 'Ricordati che il cliente Verdi preferisce essere chiamato la mattina', ARRAY['save_memory']),
  ('followup', 'Crea un follow-up commerciale tra 7 giorni per il cliente Neri', ARRAY['create_followup_task'])
ON CONFLICT DO NOTHING;

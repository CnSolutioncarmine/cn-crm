
-- Jarvis: conversations, messages, audit log
CREATE TABLE public.jarvis_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  company_id UUID,
  title TEXT NOT NULL DEFAULT 'Nuova conversazione',
  wake_word_enabled BOOLEAN NOT NULL DEFAULT true,
  voice_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_jarvis_conv_user ON public.jarvis_conversations(user_id, updated_at DESC);
ALTER TABLE public.jarvis_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_conv_owner_select" ON public.jarvis_conversations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "jarvis_conv_owner_insert" ON public.jarvis_conversations FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "jarvis_conv_owner_update" ON public.jarvis_conversations FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "jarvis_conv_owner_delete" ON public.jarvis_conversations FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE public.jarvis_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.jarvis_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('system','user','assistant','tool')),
  content TEXT,
  tool_calls JSONB,
  tool_call_id TEXT,
  audio_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_jarvis_msg_conv ON public.jarvis_messages(conversation_id, created_at);
ALTER TABLE public.jarvis_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_msg_owner_select" ON public.jarvis_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.jarvis_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
);
CREATE POLICY "jarvis_msg_owner_insert" ON public.jarvis_messages FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.jarvis_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
);
CREATE POLICY "jarvis_msg_owner_delete" ON public.jarvis_messages FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.jarvis_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
);

CREATE TABLE public.jarvis_action_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  conversation_id UUID REFERENCES public.jarvis_conversations(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected','executed','failed')),
  result JSONB,
  executed_entity_id UUID,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_jarvis_action_user ON public.jarvis_action_log(user_id, created_at DESC);
ALTER TABLE public.jarvis_action_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jarvis_action_owner_all" ON public.jarvis_action_log FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Trigger updated_at
CREATE TRIGGER trg_jarvis_conv_upd BEFORE UPDATE ON public.jarvis_conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_jarvis_action_upd BEFORE UPDATE ON public.jarvis_action_log
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

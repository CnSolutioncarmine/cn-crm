CREATE TABLE public.video_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL UNIQUE,
  initiated_by UUID NOT NULL REFERENCES auth.users(id),
  status TEXT DEFAULT 'pending',
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.video_calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can manage video calls"
  ON public.video_calls FOR ALL TO authenticated
  USING (public.is_conversation_member(conversation_id, auth.uid()));
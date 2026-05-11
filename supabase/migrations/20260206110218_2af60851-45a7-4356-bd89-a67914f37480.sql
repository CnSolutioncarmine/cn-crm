-- Table for remote assistance sessions
CREATE TABLE public.remote_assistance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.customer_ai_conversations(id) ON DELETE CASCADE,
  operator_id UUID,
  session_code TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'connecting', 'connected', 'ended')),
  mode TEXT NOT NULL DEFAULT 'guided' CHECK (mode IN ('guided', 'full')),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE public.remote_assistance_sessions ENABLE ROW LEVEL SECURITY;

-- Policy for operators to manage sessions
CREATE POLICY "Employees can manage remote assistance sessions"
ON public.remote_assistance_sessions
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.user_id = auth.uid()
    AND e.company_id = remote_assistance_sessions.company_id
  )
);

-- Public read policy for customers (they access via session_code which is validated in the app)
CREATE POLICY "Anyone can view sessions by session code"
ON public.remote_assistance_sessions
FOR SELECT
USING (session_code IS NOT NULL AND status != 'ended');

-- Index for fast lookup by session code
CREATE INDEX idx_remote_assistance_session_code ON public.remote_assistance_sessions(session_code);
CREATE INDEX idx_remote_assistance_conversation ON public.remote_assistance_sessions(conversation_id);
CREATE INDEX idx_remote_assistance_status ON public.remote_assistance_sessions(status) WHERE status != 'ended';

-- Enable realtime for session updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.remote_assistance_sessions;
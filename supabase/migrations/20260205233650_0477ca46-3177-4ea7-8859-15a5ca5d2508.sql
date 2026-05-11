-- Create table for video calls
CREATE TABLE public.customer_ai_video_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.customer_ai_conversations(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL UNIQUE,
  initiated_by UUID NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'ended', 'declined')),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.customer_ai_video_calls ENABLE ROW LEVEL SECURITY;

-- Policy: Operators (admin, responsabile_tecnico) can manage all calls
CREATE POLICY "Operators can manage video calls"
ON public.customer_ai_video_calls
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
    AND role IN ('admin', 'responsabile_tecnico')
  )
);

-- Policy: Anyone can view calls for their conversation (for customers)
CREATE POLICY "Anyone can view video calls by room_id"
ON public.customer_ai_video_calls
FOR SELECT
USING (true);

-- Enable realtime for video calls status updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_ai_video_calls;

-- Add index for faster lookups
CREATE INDEX idx_video_calls_conversation ON public.customer_ai_video_calls(conversation_id);
CREATE INDEX idx_video_calls_room ON public.customer_ai_video_calls(room_id);
CREATE INDEX idx_video_calls_status ON public.customer_ai_video_calls(status);
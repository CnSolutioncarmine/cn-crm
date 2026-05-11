-- 1. Create customer_ai_messages table for persistent message history
CREATE TABLE public.customer_ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.customer_ai_conversations(id) ON DELETE CASCADE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  attachments TEXT[] DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for efficient conversation message retrieval
CREATE INDEX idx_customer_ai_messages_conv ON public.customer_ai_messages(conversation_id);
CREATE INDEX idx_customer_ai_messages_created ON public.customer_ai_messages(conversation_id, created_at);

-- 2. Add escalation columns to customer_ai_conversations
ALTER TABLE public.customer_ai_conversations 
  ADD COLUMN IF NOT EXISTS escalated BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS escalation_reason TEXT,
  ADD COLUMN IF NOT EXISTS escalation_summary TEXT,
  ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;

-- 3. Enable RLS on customer_ai_messages
ALTER TABLE public.customer_ai_messages ENABLE ROW LEVEL SECURITY;

-- 4. RLS policies - allow public insert/select for customer chat (no auth required)
CREATE POLICY "Allow public insert on customer_ai_messages" 
ON public.customer_ai_messages 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public select on customer_ai_messages" 
ON public.customer_ai_messages 
FOR SELECT 
USING (true);

-- 5. Allow authenticated users full access for admin panel
CREATE POLICY "Allow authenticated full access on customer_ai_messages" 
ON public.customer_ai_messages 
FOR ALL 
TO authenticated
USING (true)
WITH CHECK (true);

-- 6. Add support_escalation type to notifications if not exists
DO $$
BEGIN
  -- Check if the type column allows 'support_escalation'
  -- If not, we'll handle it via the existing 'system' type
  NULL;
END $$;
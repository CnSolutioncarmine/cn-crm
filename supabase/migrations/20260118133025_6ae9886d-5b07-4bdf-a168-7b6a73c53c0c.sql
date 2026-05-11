-- Tabella conversazioni AI per ticket
CREATE TABLE public.ticket_ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  user_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tabella messaggi AI
CREATE TABLE public.ticket_ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.ticket_ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  sources JSONB DEFAULT '[]'::jsonb,
  tool_calls JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indici per performance
CREATE INDEX idx_ai_conv_ticket ON public.ticket_ai_conversations(ticket_id);
CREATE INDEX idx_ai_conv_company ON public.ticket_ai_conversations(company_id);
CREATE INDEX idx_ai_msg_conv ON public.ticket_ai_messages(conversation_id);
CREATE INDEX idx_ai_msg_created ON public.ticket_ai_messages(created_at);

-- Enable RLS
ALTER TABLE public.ticket_ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_ai_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ticket_ai_conversations
CREATE POLICY "Users can view their company conversations"
ON public.ticket_ai_conversations FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create conversations for their company"
ON public.ticket_ai_conversations FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update their own conversations"
ON public.ticket_ai_conversations FOR UPDATE
USING (user_id = auth.uid());

-- RLS Policies for ticket_ai_messages
CREATE POLICY "Users can view messages from their company conversations"
ON public.ticket_ai_messages FOR SELECT
USING (
  conversation_id IN (
    SELECT id FROM public.ticket_ai_conversations 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Users can create messages in their company conversations"
ON public.ticket_ai_messages FOR INSERT
WITH CHECK (
  conversation_id IN (
    SELECT id FROM public.ticket_ai_conversations 
    WHERE company_id IN (
      SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
    )
  )
);

-- Trigger per updated_at
CREATE TRIGGER update_ticket_ai_conversations_updated_at
BEFORE UPDATE ON public.ticket_ai_conversations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
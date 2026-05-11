-- =============================================
-- CHAT SYSTEM - DATABASE SCHEMA
-- =============================================

-- Enum per tipo di chat
CREATE TYPE public.chat_type AS ENUM ('internal', 'customer_support');

-- Enum per tipo di conversazione
CREATE TYPE public.conversation_type AS ENUM ('direct', 'group', 'channel', 'support_ticket');

-- Enum per stato ticket chat (diverso da ticket_status esistente)
CREATE TYPE public.chat_ticket_status AS ENUM ('open', 'in_progress', 'waiting_customer', 'closed');

-- Enum per priorità ticket chat
CREATE TYPE public.chat_ticket_priority AS ENUM ('low', 'medium', 'high', 'urgent');

-- Enum per stato utente
CREATE TYPE public.user_presence_status AS ENUM ('online', 'busy', 'away', 'offline');

-- =============================================
-- TABELLA CONVERSAZIONI
-- =============================================
CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  chat_type chat_type NOT NULL DEFAULT 'internal',
  conversation_type conversation_type NOT NULL DEFAULT 'direct',
  name TEXT,
  description TEXT,
  avatar_url TEXT,
  is_archived BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  last_message_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- TABELLA MEMBRI CONVERSAZIONE
-- =============================================
CREATE TABLE public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role TEXT DEFAULT 'member',
  nickname TEXT,
  is_muted BOOLEAN DEFAULT FALSE,
  last_read_at TIMESTAMPTZ DEFAULT now(),
  joined_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);

-- =============================================
-- TABELLA MESSAGGI
-- =============================================
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  content TEXT,
  message_type TEXT DEFAULT 'text',
  is_pinned BOOLEAN DEFAULT FALSE,
  reply_to_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  is_edited BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- TABELLA ALLEGATI
-- =============================================
CREATE TABLE public.message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT,
  file_url TEXT NOT NULL,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- TABELLA TICKET SUPPORTO CLIENTI
-- =============================================
CREATE TABLE public.chat_support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL UNIQUE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  
  customer_name TEXT,
  customer_email TEXT,
  customer_phone TEXT,
  
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  related_ticket_id UUID REFERENCES public.tickets(id) ON DELETE SET NULL,
  
  status chat_ticket_status DEFAULT 'open',
  priority chat_ticket_priority DEFAULT 'medium',
  
  assigned_to UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  department TEXT,
  
  subject TEXT,
  tags TEXT[],
  sla_due_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- TABELLA PRESENZA UTENTE
-- =============================================
CREATE TABLE public.user_presence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  status user_presence_status DEFAULT 'offline',
  status_message TEXT,
  last_seen_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- TABELLA NOTIFICHE PUSH
-- =============================================
CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device_type TEXT,
  device_name TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, endpoint)
);

-- =============================================
-- TABELLA MESSAGGI NON LETTI
-- =============================================
CREATE TABLE public.unread_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  count INTEGER DEFAULT 0,
  last_message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, conversation_id)
);

-- =============================================
-- INDICI
-- =============================================
CREATE INDEX idx_conversations_company ON public.conversations(company_id);
CREATE INDEX idx_conversations_type ON public.conversations(chat_type, conversation_type);
CREATE INDEX idx_conversations_last_message ON public.conversations(last_message_at DESC);
CREATE INDEX idx_messages_conversation ON public.messages(conversation_id);
CREATE INDEX idx_messages_sender ON public.messages(sender_id);
CREATE INDEX idx_messages_created ON public.messages(created_at DESC);
CREATE INDEX idx_messages_conversation_created ON public.messages(conversation_id, created_at DESC);
CREATE INDEX idx_conversation_members_user ON public.conversation_members(user_id);
CREATE INDEX idx_conversation_members_conv ON public.conversation_members(conversation_id);
CREATE INDEX idx_chat_support_tickets_status ON public.chat_support_tickets(status);
CREATE INDEX idx_chat_support_tickets_client ON public.chat_support_tickets(client_id);
CREATE INDEX idx_chat_support_tickets_assigned ON public.chat_support_tickets(assigned_to);
CREATE INDEX idx_unread_messages_user ON public.unread_messages(user_id);

-- =============================================
-- TRIGGERS
-- =============================================
CREATE TRIGGER update_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chat_support_tickets_updated_at
  BEFORE UPDATE ON public.chat_support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_presence_updated_at
  BEFORE UPDATE ON public.user_presence
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================
-- ENABLE RLS
-- =============================================
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unread_messages ENABLE ROW LEVEL SECURITY;

-- =============================================
-- RLS POLICIES
-- =============================================
CREATE POLICY "Users can view conversations they are members of"
ON public.conversations FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = conversations.id AND user_id = auth.uid()
  )
);

CREATE POLICY "Users can create conversations"
ON public.conversations FOR INSERT TO authenticated
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Conversation admins can update"
ON public.conversations FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = conversations.id AND user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Members can view other members"
ON public.conversation_members FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.conversation_members cm
    WHERE cm.conversation_id = conversation_members.conversation_id AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Admins can add members"
ON public.conversation_members FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.conversation_members cm
    WHERE cm.conversation_id = conversation_members.conversation_id AND cm.user_id = auth.uid() AND cm.role = 'admin'
  )
  OR user_id = auth.uid()
);

CREATE POLICY "Users can update their own membership"
ON public.conversation_members FOR UPDATE TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Members can view messages"
ON public.messages FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = messages.conversation_id AND user_id = auth.uid()
  )
);

CREATE POLICY "Members can send messages"
ON public.messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = messages.conversation_id AND user_id = auth.uid()
  )
);

CREATE POLICY "Senders can edit their messages"
ON public.messages FOR UPDATE TO authenticated
USING (sender_id = auth.uid());

CREATE POLICY "Members can view attachments"
ON public.message_attachments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.messages m
    JOIN public.conversation_members cm ON cm.conversation_id = m.conversation_id
    WHERE m.id = message_attachments.message_id AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Senders can add attachments"
ON public.message_attachments FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.messages m
    WHERE m.id = message_attachments.message_id AND m.sender_id = auth.uid()
  )
);

CREATE POLICY "Staff can view all support tickets"
ON public.chat_support_tickets FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.user_id = auth.uid() AND e.company_id = chat_support_tickets.company_id
  )
);

CREATE POLICY "Staff can update support tickets"
ON public.chat_support_tickets FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.user_id = auth.uid() AND e.company_id = chat_support_tickets.company_id
  )
);

CREATE POLICY "Staff can insert support tickets"
ON public.chat_support_tickets FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.user_id = auth.uid() AND e.company_id = chat_support_tickets.company_id
  )
);

CREATE POLICY "Users can view presence"
ON public.user_presence FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Users can insert their presence"
ON public.user_presence FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own presence"
ON public.user_presence FOR UPDATE TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can manage their subscriptions"
ON public.push_subscriptions FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view their unread counts"
ON public.unread_messages FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can manage their unread counts"
ON public.unread_messages FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- =============================================
-- ENABLE REALTIME
-- =============================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presence;
ALTER PUBLICATION supabase_realtime ADD TABLE public.unread_messages;
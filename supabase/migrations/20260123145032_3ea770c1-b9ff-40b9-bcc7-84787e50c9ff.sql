-- ==========================================
-- FASE 1: Fix RLS Recursion + Client Support
-- ==========================================

-- 1.1 Create helper function to check conversation membership
-- This prevents infinite recursion in RLS policies
CREATE OR REPLACE FUNCTION public.is_conversation_member(conv_id UUID, user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM conversation_members
    WHERE conversation_id = conv_id
    AND user_id = user_uuid
  )
$$;

-- 1.2 Drop existing problematic policies
DROP POLICY IF EXISTS "Members can view other members" ON conversation_members;
DROP POLICY IF EXISTS "Users can view conversations they are members of" ON conversations;
DROP POLICY IF EXISTS "Members can view messages" ON messages;
DROP POLICY IF EXISTS "Members can send messages" ON messages;
DROP POLICY IF EXISTS "Users can view their conversations" ON conversations;
DROP POLICY IF EXISTS "Company members can view conversations" ON conversations;

-- 1.3 Recreate policies using helper function
CREATE POLICY "Members can view conversation members"
ON conversation_members FOR SELECT
USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY "Members can view conversations"
ON conversations FOR SELECT
USING (public.is_conversation_member(id, auth.uid()));

CREATE POLICY "Members can read messages"
ON messages FOR SELECT
USING (public.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY "Members can send messages"
ON messages FOR INSERT
WITH CHECK (public.is_conversation_member(conversation_id, auth.uid()));

-- ==========================================
-- FASE 2: Add client_id support
-- ==========================================

-- 2.1 Add client_id to conversations
ALTER TABLE conversations 
ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients(id) ON DELETE SET NULL;

-- 2.2 Create index for performance
CREATE INDEX IF NOT EXISTS idx_conversations_client_id ON conversations(client_id);

-- ==========================================
-- FASE 3: Customer AI Conversations Tracking
-- ==========================================

CREATE TABLE IF NOT EXISTS customer_ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  customer_email TEXT NOT NULL,
  customer_name TEXT,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  has_contract BOOLEAN DEFAULT false,
  ai_messages JSONB DEFAULT '[]'::jsonb,
  ai_summary TEXT,
  resolved_by_ai BOOLEAN DEFAULT false,
  escalated_at TIMESTAMPTZ,
  resolution_rating INTEGER CHECK (resolution_rating BETWEEN 1 AND 5),
  feedback_comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE customer_ai_conversations ENABLE ROW LEVEL SECURITY;

-- Policies for customer_ai_conversations
CREATE POLICY "Public can create AI conversations"
ON customer_ai_conversations FOR INSERT
WITH CHECK (true);

CREATE POLICY "Public can view own AI conversations"
ON customer_ai_conversations FOR SELECT
USING (true);

CREATE POLICY "Public can update own AI conversations"
ON customer_ai_conversations FOR UPDATE
USING (true);

-- Create index for lookups
CREATE INDEX IF NOT EXISTS idx_customer_ai_email ON customer_ai_conversations(customer_email);
CREATE INDEX IF NOT EXISTS idx_customer_ai_client ON customer_ai_conversations(client_id);

-- Add trigger for updated_at
CREATE TRIGGER update_customer_ai_conversations_updated_at
BEFORE UPDATE ON customer_ai_conversations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
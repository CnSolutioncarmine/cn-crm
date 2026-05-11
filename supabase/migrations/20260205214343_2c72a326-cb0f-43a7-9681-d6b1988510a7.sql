-- 1. Add takeover columns to customer_ai_conversations
ALTER TABLE customer_ai_conversations 
ADD COLUMN IF NOT EXISTS taken_over_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS taken_over_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS is_human_controlled BOOLEAN DEFAULT FALSE;

-- 2. Add operator tracking columns to customer_ai_messages
ALTER TABLE customer_ai_messages 
ADD COLUMN IF NOT EXISTS sent_by_user_id UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS sender_name TEXT;

-- 3. Enable Realtime for AI messages and conversations
ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_ai_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_ai_conversations;

-- 4. Create has_role function if not exists (needed for RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
    AND role = _role::app_role
  )
$$;

-- 5. RLS Policy for tech manager to view all AI conversations
CREATE POLICY "tech_manager_view_ai_conversations"
ON customer_ai_conversations FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'responsabile_tecnico')
);

-- 6. RLS Policy for tech manager to update conversations (takeover)
CREATE POLICY "tech_manager_takeover_conversations"
ON customer_ai_conversations FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'responsabile_tecnico')
);

-- 7. RLS Policy for tech manager to view all AI messages
CREATE POLICY "tech_manager_view_ai_messages"
ON customer_ai_messages FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'responsabile_tecnico')
);

-- 8. RLS Policy for tech manager to insert messages (operator responses)
CREATE POLICY "tech_manager_insert_messages"
ON customer_ai_messages FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'responsabile_tecnico')
);
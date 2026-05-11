-- Function to count unread messages for a conversation
CREATE OR REPLACE FUNCTION public.get_conversation_unread_count(conv_id UUID, for_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COUNT(*)::INTEGER 
  FROM messages m
  JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = for_user_id
  WHERE m.conversation_id = conv_id
    AND m.created_at > COALESCE(cm.last_read_at, '1970-01-01'::timestamptz)
    AND m.sender_id != for_user_id
    AND m.is_deleted = false
$$;

-- Function to get the last message of a conversation
CREATE OR REPLACE FUNCTION public.get_conversation_last_message(conv_id UUID)
RETURNS TABLE(id UUID, content TEXT, created_at TIMESTAMPTZ, sender_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT m.id, m.content, m.created_at, m.sender_id
  FROM messages m
  WHERE m.conversation_id = conv_id
    AND m.is_deleted = false
  ORDER BY m.created_at DESC
  LIMIT 1
$$;
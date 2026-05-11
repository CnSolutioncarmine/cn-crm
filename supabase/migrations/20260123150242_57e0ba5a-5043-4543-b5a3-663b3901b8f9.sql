-- Create SECURITY DEFINER function to check if user can add members
CREATE OR REPLACE FUNCTION public.can_add_conversation_member(
  conv_id UUID, 
  target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- User is adding themselves
    target_user_id = auth.uid()
    OR
    -- User is the conversation creator
    EXISTS (
      SELECT 1 FROM conversations 
      WHERE id = conv_id AND created_by = auth.uid()
    )
    OR
    -- User is already an admin of the conversation
    EXISTS (
      SELECT 1 FROM conversation_members 
      WHERE conversation_id = conv_id 
      AND user_id = auth.uid() 
      AND role = 'admin'
    )
$$;

-- Drop the problematic policy
DROP POLICY IF EXISTS "Admins can add members" ON conversation_members;

-- Create new policy using the SECURITY DEFINER function
CREATE POLICY "Users can add conversation members"
ON conversation_members FOR INSERT TO authenticated
WITH CHECK (
  public.can_add_conversation_member(conversation_id, user_id)
);
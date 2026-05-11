DROP POLICY IF EXISTS "Members can view conversations" ON conversations;
CREATE POLICY "Members can view conversations" ON conversations
  FOR SELECT USING (
    is_conversation_member(id, auth.uid()) OR created_by = auth.uid()
  );
-- Migrate historical messages from ai_messages JSON to customer_ai_messages table
-- This is a one-time migration to ensure all messages are in the dedicated table

DO $$
DECLARE
  conv RECORD;
  msg JSONB;
  msg_id TEXT;
  msg_role TEXT;
  msg_content TEXT;
  msg_timestamp TIMESTAMPTZ;
  msg_idx INT;
BEGIN
  -- Loop through all conversations with ai_messages
  FOR conv IN 
    SELECT id, ai_messages 
    FROM customer_ai_conversations 
    WHERE ai_messages IS NOT NULL 
      AND jsonb_array_length(ai_messages) > 0
  LOOP
    msg_idx := 0;
    -- Loop through each message in the JSON array
    FOR msg IN SELECT * FROM jsonb_array_elements(conv.ai_messages)
    LOOP
      msg_id := msg->>'id';
      msg_role := msg->>'role';
      msg_content := msg->>'content';
      msg_timestamp := COALESCE(
        (msg->>'timestamp')::timestamptz,
        (msg->>'created_at')::timestamptz,
        NOW()
      );
      
      -- Only insert if not already exists (check by conversation_id and content+role combo to avoid duplicates)
      IF NOT EXISTS (
        SELECT 1 FROM customer_ai_messages 
        WHERE conversation_id = conv.id 
          AND role = msg_role 
          AND content = msg_content
      ) THEN
        INSERT INTO customer_ai_messages (
          conversation_id,
          role,
          content,
          created_at
        ) VALUES (
          conv.id,
          msg_role,
          msg_content,
          msg_timestamp
        );
      END IF;
      
      msg_idx := msg_idx + 1;
    END LOOP;
  END LOOP;
END $$;
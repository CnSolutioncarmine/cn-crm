-- Add AI support fields to conversations table
ALTER TABLE conversations 
ADD COLUMN IF NOT EXISTS ai_enabled BOOLEAN DEFAULT false;

-- Add is_ai_response field to messages table
ALTER TABLE messages 
ADD COLUMN IF NOT EXISTS is_ai_response BOOLEAN DEFAULT false;

-- Add new conversation type value 'ai_assistant' (if not exists)
DO $$ 
BEGIN
    ALTER TYPE conversation_type ADD VALUE IF NOT EXISTS 'ai_assistant';
EXCEPTION WHEN duplicate_object THEN
    NULL;
END $$;

-- Create index for faster AI-related queries
CREATE INDEX IF NOT EXISTS idx_conversations_ai_enabled 
ON conversations(ai_enabled) 
WHERE ai_enabled = true;

CREATE INDEX IF NOT EXISTS idx_messages_ai_response 
ON messages(is_ai_response) 
WHERE is_ai_response = true;
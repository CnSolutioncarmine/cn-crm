-- Add resolved_at column to track resolution time
ALTER TABLE customer_ai_conversations 
ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- Create index for analytics queries
CREATE INDEX IF NOT EXISTS idx_customer_ai_conversations_resolved_at 
ON customer_ai_conversations(resolved_at) 
WHERE resolved_at IS NOT NULL;
-- Add granular feedback fields to customer_ai_conversations
ALTER TABLE customer_ai_conversations 
ADD COLUMN IF NOT EXISTS clarity_rating integer CHECK (clarity_rating >= 1 AND clarity_rating <= 5),
ADD COLUMN IF NOT EXISTS usefulness_rating integer CHECK (usefulness_rating >= 1 AND usefulness_rating <= 5),
ADD COLUMN IF NOT EXISTS would_recommend boolean,
ADD COLUMN IF NOT EXISTS feedback_submitted_at timestamptz;
-- Phase 2: Add sources_used column to track which solutions were used
ALTER TABLE customer_ai_messages 
ADD COLUMN IF NOT EXISTS sources_used jsonb DEFAULT '[]';

-- Phase 4: Add sentiment tracking and message count to conversations
ALTER TABLE customer_ai_conversations 
ADD COLUMN IF NOT EXISTS sentiment_score integer DEFAULT 3;
  
ALTER TABLE customer_ai_conversations 
ADD COLUMN IF NOT EXISTS message_count integer DEFAULT 0;

-- Add check constraint for sentiment score (1-5 scale)
ALTER TABLE customer_ai_conversations 
DROP CONSTRAINT IF EXISTS sentiment_score_range;

ALTER TABLE customer_ai_conversations 
ADD CONSTRAINT sentiment_score_range CHECK (sentiment_score >= 1 AND sentiment_score <= 5);

-- RPC function to increment solution success count
CREATE OR REPLACE FUNCTION increment_solution_success(p_solution_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE ai_learned_solutions 
  SET success_count = COALESCE(success_count, 0) + 1,
      updated_at = now()
  WHERE id = p_solution_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC function to increment solution failure count
CREATE OR REPLACE FUNCTION increment_solution_failure(p_solution_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE ai_learned_solutions 
  SET failure_count = COALESCE(failure_count, 0) + 1,
      updated_at = now()
  WHERE id = p_solution_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
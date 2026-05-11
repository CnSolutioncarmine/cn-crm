-- Add rating column to customer_ai_messages for per-message feedback
ALTER TABLE public.customer_ai_messages 
ADD COLUMN IF NOT EXISTS rating TEXT CHECK (rating IN ('positive', 'negative'));

-- Add index for faster rating queries
CREATE INDEX IF NOT EXISTS idx_customer_ai_messages_rating 
ON public.customer_ai_messages(rating) 
WHERE rating IS NOT NULL;
-- Add missing company_id column to customer_ai_conversations
ALTER TABLE public.customer_ai_conversations 
ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id);

-- Add index for company filtering
CREATE INDEX IF NOT EXISTS idx_customer_ai_conversations_company 
ON public.customer_ai_conversations(company_id);

-- Update RLS policy for company-scoped access
CREATE POLICY "company_staff_view_ai_conversations" 
ON public.customer_ai_conversations 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM employees e 
    WHERE e.user_id = auth.uid() 
    AND e.company_id = customer_ai_conversations.company_id
  )
);
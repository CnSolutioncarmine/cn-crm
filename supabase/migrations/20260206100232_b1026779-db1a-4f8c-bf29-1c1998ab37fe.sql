-- Drop the restrictive policy and create a more permissive one that includes legacy conversations
DROP POLICY IF EXISTS "company_staff_view_ai_conversations" ON public.customer_ai_conversations;

-- Create updated policy that allows viewing:
-- 1. Conversations with matching company_id
-- 2. Legacy conversations without company_id (for backward compatibility)
CREATE POLICY "company_staff_view_ai_conversations" 
ON public.customer_ai_conversations 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM employees e 
    WHERE e.user_id = auth.uid() 
    AND (
      customer_ai_conversations.company_id IS NULL 
      OR e.company_id = customer_ai_conversations.company_id
    )
  )
);

-- Update existing conversations to set company_id based on the machine's client's company
UPDATE customer_ai_conversations cac
SET company_id = cl.company_id
FROM machines m
JOIN clients cl ON m.client_id = cl.id
WHERE cac.company_id IS NULL
AND cac.customer_email LIKE '%@machine.local'
AND UPPER(SPLIT_PART(cac.customer_email, '@', 1)) = UPPER(m.serial_number);

-- For remaining conversations without company_id, set to the first active company
UPDATE customer_ai_conversations
SET company_id = (SELECT id FROM companies WHERE is_active = true LIMIT 1)
WHERE company_id IS NULL;
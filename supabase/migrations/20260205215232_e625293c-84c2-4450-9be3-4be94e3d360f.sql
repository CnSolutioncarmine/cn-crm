-- 1. Aggiungere colonna per collegare ticket a conversazione AI
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS source_ai_conversation_id UUID 
REFERENCES customer_ai_conversations(id);

-- 2. Aggiungere colonne a customer_ai_conversations
ALTER TABLE customer_ai_conversations
ADD COLUMN IF NOT EXISTS ticket_id UUID REFERENCES tickets(id),
ADD COLUMN IF NOT EXISTS machine_id UUID REFERENCES machines(id);

-- 3. Index per query veloci
CREATE INDEX IF NOT EXISTS idx_tickets_source_ai_conv 
ON tickets(source_ai_conversation_id) WHERE source_ai_conversation_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_conversations_ticket 
ON customer_ai_conversations(ticket_id) WHERE ticket_id IS NOT NULL;

-- 4. RLS per permettere lettura conversazione AI collegata al ticket (staff)
CREATE POLICY "staff_view_linked_ai_conversations"
ON customer_ai_conversations FOR SELECT
TO authenticated
USING (
  ticket_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM tickets t
    JOIN employees e ON e.user_id = auth.uid()
    WHERE t.id = customer_ai_conversations.ticket_id 
    AND t.company_id = e.company_id
  )
);

-- 5. RLS per permettere al cliente di vedere la propria conversazione collegata a ticket
CREATE POLICY "customer_view_own_ai_conversations"
ON customer_ai_conversations FOR SELECT
TO authenticated
USING (
  -- Cliente può vedere le proprie conversazioni (basato su customer_email o session)
  EXISTS (
    SELECT 1 FROM customer_users cu
    WHERE cu.user_id = auth.uid()
    AND cu.is_active = true
    AND customer_ai_conversations.customer_email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  )
);

-- 6. RLS per messaggi - staff può leggere messaggi di conversazioni con ticket
CREATE POLICY "staff_view_linked_ai_messages"
ON customer_ai_messages FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM customer_ai_conversations c
    JOIN tickets t ON t.id = c.ticket_id
    JOIN employees e ON e.user_id = auth.uid()
    WHERE c.id = customer_ai_messages.conversation_id
    AND t.company_id = e.company_id
  )
);

-- 7. RLS per messaggi - cliente può leggere propri messaggi
CREATE POLICY "customer_view_own_ai_messages"
ON customer_ai_messages FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM customer_ai_conversations c
    JOIN customer_users cu ON cu.user_id = auth.uid()
    WHERE c.id = customer_ai_messages.conversation_id
    AND cu.is_active = true
    AND c.customer_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);
-- Tabella conversazioni vendita AI
CREATE TABLE sales_ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id),
  client_id uuid REFERENCES clients(id),
  customer_email text NOT NULL,
  customer_name text,
  price_list_id uuid,
  is_human_controlled boolean DEFAULT false,
  taken_over_by uuid REFERENCES auth.users(id),
  taken_over_at timestamptz,
  message_count integer DEFAULT 0,
  cart_value numeric DEFAULT 0,
  conversion_completed boolean DEFAULT false,
  order_id uuid,
  status text DEFAULT 'active' CHECK (status IN ('active', 'closed', 'converted')),
  last_message_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabella messaggi vendita AI
CREATE TABLE sales_ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES sales_ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  attachments text[] DEFAULT '{}',
  sent_by_user_id uuid REFERENCES auth.users(id),
  sender_name text,
  created_at timestamptz DEFAULT now()
);

-- RLS Policies per sales_ai_conversations
ALTER TABLE sales_ai_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view sales conversations"
ON sales_ai_conversations FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Company members can update sales conversations"
ON sales_ai_conversations FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Service role can insert sales conversations"
ON sales_ai_conversations FOR INSERT
WITH CHECK (true);

-- RLS Policies per sales_ai_messages
ALTER TABLE sales_ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view sales messages"
ON sales_ai_messages FOR SELECT
USING (
  conversation_id IN (
    SELECT id FROM sales_ai_conversations
    WHERE company_id IN (
      SELECT company_id FROM company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Company members can insert sales messages"
ON sales_ai_messages FOR INSERT
WITH CHECK (
  conversation_id IN (
    SELECT id FROM sales_ai_conversations
    WHERE company_id IN (
      SELECT company_id FROM company_memberships 
      WHERE user_id = auth.uid()
    )
  )
);

CREATE POLICY "Service role can insert sales messages"
ON sales_ai_messages FOR INSERT
WITH CHECK (true);

-- Abilita Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE sales_ai_conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE sales_ai_messages;

-- Indici per performance
CREATE INDEX idx_sales_ai_conv_company ON sales_ai_conversations(company_id, updated_at DESC);
CREATE INDEX idx_sales_ai_conv_status ON sales_ai_conversations(company_id, status, last_message_at DESC);
CREATE INDEX idx_sales_ai_msg_conv ON sales_ai_messages(conversation_id, created_at);

-- Trigger per aggiornare updated_at
CREATE OR REPLACE FUNCTION update_sales_ai_conversation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_sales_ai_conversations_updated_at
  BEFORE UPDATE ON sales_ai_conversations
  FOR EACH ROW
  EXECUTE FUNCTION update_sales_ai_conversation_updated_at();

-- Trigger per aggiornare message_count e last_message_at
CREATE OR REPLACE FUNCTION update_sales_conversation_on_message()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE sales_ai_conversations
  SET 
    message_count = message_count + 1,
    last_message_at = NEW.created_at,
    updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_sales_conversation_on_new_message
  AFTER INSERT ON sales_ai_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_sales_conversation_on_message();
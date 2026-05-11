
ALTER TABLE customer_ai_conversations 
  ADD COLUMN IF NOT EXISTS assigned_technician_id uuid REFERENCES auth.users(id);

CREATE INDEX IF NOT EXISTS idx_customer_ai_conv_technician 
  ON customer_ai_conversations(assigned_technician_id) 
  WHERE assigned_technician_id IS NOT NULL;

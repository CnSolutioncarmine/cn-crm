-- Add scheduling fields to tickets
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scheduled_date DATE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scheduled_time TIME;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS scheduled_order INTEGER;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS estimated_duration_minutes INTEGER DEFAULT 60;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS appointment_confirmed BOOLEAN DEFAULT false;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS appointment_notes TEXT;

-- Add ticket_id to conversations for linking chat to tickets
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS ticket_id UUID REFERENCES tickets(id) ON DELETE SET NULL;

-- Create index for performance on scheduled tickets
CREATE INDEX IF NOT EXISTS idx_tickets_scheduled ON tickets(assigned_to, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_tickets_scheduled_date ON tickets(scheduled_date) WHERE scheduled_date IS NOT NULL;

-- Create index for ticket conversations
CREATE INDEX IF NOT EXISTS idx_conversations_ticket ON conversations(ticket_id) WHERE ticket_id IS NOT NULL;
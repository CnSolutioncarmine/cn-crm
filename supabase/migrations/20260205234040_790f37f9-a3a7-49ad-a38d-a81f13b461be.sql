-- Add new ticket type for material/toner requests
ALTER TYPE ticket_type ADD VALUE IF NOT EXISTS 'richiesta_materiale';
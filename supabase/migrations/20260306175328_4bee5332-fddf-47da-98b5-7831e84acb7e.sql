
-- Update the check constraint to include 'document_uploaded'
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type = ANY (ARRAY['low_stock', 'payment_due', 'payment_overdue', 'order_status', 'system', 'document_uploaded']));

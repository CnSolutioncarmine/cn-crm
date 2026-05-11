-- Add payment method and forfait amount fields to tickets
ALTER TABLE public.tickets 
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS forfait_amount NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS is_forfait BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.tickets.payment_method IS 'How the customer will pay: contanti, carta, bonifico, assegno, etc.';
COMMENT ON COLUMN public.tickets.forfait_amount IS 'Fixed forfait amount if is_forfait is true';
COMMENT ON COLUMN public.tickets.is_forfait IS 'Whether this is a fixed forfait intervention';
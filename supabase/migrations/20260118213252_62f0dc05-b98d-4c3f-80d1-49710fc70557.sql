-- Add block fields to clients table
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS block_type TEXT CHECK (block_type IN ('none', 'administrative', 'payment_due', 'other')),
ADD COLUMN IF NOT EXISTS block_reason TEXT,
ADD COLUMN IF NOT EXISTS block_amount NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS blocked_by UUID REFERENCES auth.users(id);

-- Set default value for existing records
UPDATE public.clients SET block_type = 'none' WHERE block_type IS NULL;

-- Create a view or function to get outstanding amounts for a client
CREATE OR REPLACE FUNCTION public.get_client_outstanding_amount(p_client_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT COALESCE(SUM(amount - COALESCE(paid_amount, 0)), 0)
  FROM public.customer_ledger
  WHERE client_id = p_client_id
    AND status IN ('aperto', 'parziale')
$$;

-- Add comment
COMMENT ON COLUMN public.clients.block_type IS 'Type of block: none, administrative, payment_due, other';
COMMENT ON COLUMN public.clients.block_reason IS 'Reason for the block';
COMMENT ON COLUMN public.clients.block_amount IS 'Outstanding amount (auto-calculated for payment_due blocks)';
COMMENT ON COLUMN public.clients.blocked_at IS 'When the block was applied';
COMMENT ON COLUMN public.clients.blocked_by IS 'User who applied the block';
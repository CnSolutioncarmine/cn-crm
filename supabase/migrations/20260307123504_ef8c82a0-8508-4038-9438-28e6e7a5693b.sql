-- Add requires_contract flag to products
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS requires_contract boolean NOT NULL DEFAULT false;

-- Add index for filtering
CREATE INDEX IF NOT EXISTS idx_products_requires_contract ON public.products (requires_contract) WHERE requires_contract = true;

COMMENT ON COLUMN public.products.requires_contract IS 'If true, only customers with an active contract can purchase this product';

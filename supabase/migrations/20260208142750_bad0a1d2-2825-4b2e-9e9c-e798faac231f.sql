-- Create table to track price change history
CREATE TABLE public.product_price_changes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  previous_price NUMERIC,
  new_price NUMERIC NOT NULL,
  change_source TEXT NOT NULL DEFAULT 'manual', -- 'manual', 'ai_suggested', 'import', 'bulk_update'
  change_reason TEXT,
  competitor_avg_at_change NUMERIC,
  competitor_min_at_change NUMERIC,
  margin_percent_at_change NUMERIC,
  applied_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  company_id UUID REFERENCES public.companies(id)
);

-- Enable RLS
ALTER TABLE public.product_price_changes ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view price changes"
  ON public.product_price_changes
  FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert price changes"
  ON public.product_price_changes
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Create index for faster lookups
CREATE INDEX idx_product_price_changes_product_id ON public.product_price_changes(product_id);
CREATE INDEX idx_product_price_changes_created_at ON public.product_price_changes(created_at DESC);
-- Create enum for sales training types
CREATE TYPE ai_sales_training_type AS ENUM (
  'upsell', 'crosssell', 'offer', 
  'product_pitch', 'price_objection', 'bundle'
);

-- Create the ai_sales_training table
CREATE TABLE ai_sales_training (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  training_type ai_sales_training_type NOT NULL,
  trigger_keywords text[] DEFAULT '{}',
  trigger_context text,
  response_template text NOT NULL,
  products_to_suggest jsonb DEFAULT '[]',
  pricing_rules jsonb DEFAULT '{}',
  applies_to_categories text[] DEFAULT '{}',
  applies_to_brands text[] DEFAULT '{}',
  applies_to_client_tiers text[] DEFAULT '{}',
  min_cart_value numeric DEFAULT 0,
  is_active boolean DEFAULT true,
  priority integer DEFAULT 0,
  times_used integer DEFAULT 0,
  conversion_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE ai_sales_training ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Company members can view sales training
CREATE POLICY "Company members can view sales training"
ON ai_sales_training FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- RLS Policy: Company members can insert sales training
CREATE POLICY "Company members can insert sales training"
ON ai_sales_training FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- RLS Policy: Company members can update sales training
CREATE POLICY "Company members can update sales training"
ON ai_sales_training FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- RLS Policy: Company members can delete sales training
CREATE POLICY "Company members can delete sales training"
ON ai_sales_training FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Performance index
CREATE INDEX idx_ai_sales_training_company ON ai_sales_training(company_id, is_active);
CREATE INDEX idx_ai_sales_training_type ON ai_sales_training(training_type);
CREATE INDEX idx_ai_sales_training_keywords ON ai_sales_training USING GIN(trigger_keywords);

-- Trigger for updated_at
CREATE TRIGGER update_ai_sales_training_updated_at
  BEFORE UPDATE ON ai_sales_training
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
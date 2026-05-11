-- Tabella suggerimenti strategie vendita AI
CREATE TABLE ai_sales_strategy_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id),
  suggestion_type text NOT NULL CHECK (suggestion_type IN (
    'upsell', 'crosssell', 'offer', 'bundle', 'product_pitch', 'price_objection'
  )),
  name text NOT NULL,
  description text,
  trigger_keywords text[] DEFAULT '{}',
  response_template text NOT NULL,
  products_to_suggest jsonb DEFAULT '[]',
  confidence_score numeric DEFAULT 0,
  source_conversations uuid[] DEFAULT '{}',
  source_insight text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'dismissed')),
  auto_applied boolean DEFAULT false,
  applied_training_id uuid REFERENCES ai_sales_training(id),
  created_at timestamptz DEFAULT now(),
  processed_at timestamptz
);

-- Impostazioni auto-apply per company
CREATE TABLE ai_sales_auto_apply_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) UNIQUE,
  is_enabled boolean DEFAULT false,
  min_confidence_threshold numeric DEFAULT 80,
  allowed_types text[] DEFAULT ARRAY['upsell', 'crosssell', 'bundle'],
  daily_limit integer DEFAULT 3,
  notify_on_apply boolean DEFAULT true,
  notification_email text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE ai_sales_strategy_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_sales_auto_apply_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can manage suggestions"
ON ai_sales_strategy_suggestions FOR ALL
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Company members can manage auto-apply settings"
ON ai_sales_auto_apply_settings FOR ALL
USING (
  company_id IN (
    SELECT company_id FROM company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Indici
CREATE INDEX idx_suggestions_company_status 
ON ai_sales_strategy_suggestions(company_id, status);

CREATE INDEX idx_auto_apply_company 
ON ai_sales_auto_apply_settings(company_id);
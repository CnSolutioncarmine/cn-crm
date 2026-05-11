-- 1. Aggiungere colonna sales_price_list_id su clients
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS sales_price_list_id UUID REFERENCES price_lists(id);

COMMENT ON COLUMN clients.sales_price_list_id IS 
  'Listino vendita prodotti associato al cliente per e-commerce';

-- 2. Aggiungere campi su price_lists per gestione e-commerce
ALTER TABLE price_lists
ADD COLUMN IF NOT EXISTS list_type VARCHAR(20) DEFAULT 'products',
ADD COLUMN IF NOT EXISTS applies_to_ecommerce BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_assign_to_new_clients BOOLEAN DEFAULT false;

-- 3. Creare tabella regole markup per listino
CREATE TABLE IF NOT EXISTS price_list_markup_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  price_list_id UUID REFERENCES price_lists(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  rule_type VARCHAR(20) NOT NULL CHECK (rule_type IN ('category', 'brand', 'subgroup', 'sku')),
  rule_value TEXT NOT NULL,
  markup_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  priority INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Indici per performance
CREATE INDEX IF NOT EXISTS idx_price_lists_ecommerce ON price_lists(company_id, applies_to_ecommerce) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_pricelist_markup_rules ON price_list_markup_rules(price_list_id, is_active);
CREATE INDEX IF NOT EXISTS idx_clients_price_list ON clients(sales_price_list_id);

-- 5. RLS per price_list_markup_rules
ALTER TABLE price_list_markup_rules ENABLE ROW LEVEL SECURITY;

-- Staff può gestire regole markup
CREATE POLICY "Staff manage markup rules"
ON price_list_markup_rules FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM employees 
    WHERE user_id = auth.uid()
    AND company_id = price_list_markup_rules.company_id
  )
);

-- Trigger per updated_at
CREATE OR REPLACE FUNCTION update_price_list_markup_rules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_price_list_markup_rules_updated_at ON price_list_markup_rules;
CREATE TRIGGER update_price_list_markup_rules_updated_at
BEFORE UPDATE ON price_list_markup_rules
FOR EACH ROW
EXECUTE FUNCTION update_price_list_markup_rules_updated_at();
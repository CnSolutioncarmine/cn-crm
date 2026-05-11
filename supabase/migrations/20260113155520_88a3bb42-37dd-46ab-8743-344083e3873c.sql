-- =============================================
-- FASE 1: Nuovi campi per copy_counter_groups
-- =============================================

ALTER TABLE copy_counter_groups 
ADD COLUMN IF NOT EXISTS externally_billed_qty integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS externally_billed_amount numeric(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS adjustment_method text DEFAULT 'none',
ADD COLUMN IF NOT EXISTS copy_discount_type text DEFAULT 'percentage',
ADD COLUMN IF NOT EXISTS copy_discount_value numeric(10,4) DEFAULT 0,
ADD COLUMN IF NOT EXISTS apply_discount_to text DEFAULT 'period',
ADD COLUMN IF NOT EXISTS min_billable_copies integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS min_billable_description text,
ADD COLUMN IF NOT EXISTS reference_date date,
ADD COLUMN IF NOT EXISTS reading_validity_days integer DEFAULT 5,
ADD COLUMN IF NOT EXISTS reading_acceptance_days integer DEFAULT 3,
ADD COLUMN IF NOT EXISTS reading_post_validity_days integer DEFAULT 5,
ADD COLUMN IF NOT EXISTS article_code text,
ADD COLUMN IF NOT EXISTS article_description text,
ADD COLUMN IF NOT EXISTS variant_code text,
ADD COLUMN IF NOT EXISTS variant_description text,
ADD COLUMN IF NOT EXISTS revenue_account text,
ADD COLUMN IF NOT EXISTS revenue_description text,
ADD COLUMN IF NOT EXISTS unit_of_measure text;

-- =============================================
-- FASE 2: Tabella contract_excluded_parts
-- =============================================

CREATE TABLE IF NOT EXISTS contract_excluded_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES companies(id),
  part_type text NOT NULL CHECK (part_type IN ('spare', 'consumable')),
  part_code text NOT NULL,
  part_name text,
  description text,
  extended_description text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE contract_excluded_parts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract excluded parts for their company"
ON contract_excluded_parts FOR SELECT
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can manage contract excluded parts for their company"
ON contract_excluded_parts FOR ALL
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

-- =============================================
-- FASE 3: Tabella fee_billing_rows
-- =============================================

CREATE TABLE IF NOT EXISTS fee_billing_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES companies(id),
  period_from date NOT NULL,
  period_to date NOT NULL,
  issue_date date,
  financial_amount numeric(10,2) DEFAULT 0,
  service_amount numeric(10,2) DEFAULT 0,
  fee_amount numeric(10,2) DEFAULT 0,
  contractual_fee numeric(10,2) DEFAULT 0,
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'invoiced', 'cancelled')),
  description text,
  notes text,
  doc_type text,
  invoice_number text,
  invoice_series text,
  invoice_date date,
  counterpart_code text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE fee_billing_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view fee billing rows for their company"
ON fee_billing_rows FOR SELECT
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can manage fee billing rows for their company"
ON fee_billing_rows FOR ALL
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

-- =============================================
-- FASE 4: Tabella contract_custom_properties
-- =============================================

CREATE TABLE IF NOT EXISTS contract_custom_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES companies(id),
  name text NOT NULL,
  property_type text DEFAULT 'text' CHECK (property_type IN ('text', 'number', 'date', 'boolean')),
  value text,
  default_level text,
  value_level text,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE contract_custom_properties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract custom properties for their company"
ON contract_custom_properties FOR SELECT
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can manage contract custom properties for their company"
ON contract_custom_properties FOR ALL
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

-- =============================================
-- FASE 5: Tabella free_billing_rows
-- =============================================

CREATE TABLE IF NOT EXISTS free_billing_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES companies(id),
  period_from date,
  period_to date,
  issue_date date,
  total_amount numeric(10,2) DEFAULT 0,
  description text,
  notes text,
  status text DEFAULT 'draft',
  article_code text,
  article_position integer,
  article_description text,
  unit_of_measure text,
  counterpart text,
  billing_client_code text,
  payment_code text,
  bank_code text,
  agency_code text,
  our_bank text,
  vat_code text,
  doc_type text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE free_billing_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view free billing rows for their company"
ON free_billing_rows FOR SELECT
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can manage free billing rows for their company"
ON free_billing_rows FOR ALL
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

-- =============================================
-- FASE 6: Tabelle contract_documents e contract_document_rows
-- =============================================

CREATE TABLE IF NOT EXISTS contract_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid REFERENCES contracts(id) ON DELETE CASCADE NOT NULL,
  company_id uuid REFERENCES companies(id),
  doc_type_code text,
  doc_type_name text,
  doc_date date,
  doc_series text,
  doc_number text,
  doc_total numeric(10,2) DEFAULT 0,
  row_total numeric(10,2) DEFAULT 0,
  cost_total numeric(10,2) DEFAULT 0,
  log_code text,
  activity_code text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE contract_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract documents for their company"
ON contract_documents FOR SELECT
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE POLICY "Users can manage contract documents for their company"
ON contract_documents FOR ALL
USING (company_id IN (
  SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
));

CREATE TABLE IF NOT EXISTS contract_document_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid REFERENCES contract_documents(id) ON DELETE CASCADE NOT NULL,
  row_type text,
  deposit text,
  flag_r text,
  article_code text,
  article_position integer,
  description text,
  unit_of_measure text,
  quantity numeric(10,4) DEFAULT 0,
  price numeric(10,4) DEFAULT 0,
  cost numeric(10,4) DEFAULT 0,
  markup1 numeric(5,2) DEFAULT 0,
  markup2 numeric(5,2) DEFAULT 0,
  discount1 numeric(5,2) DEFAULT 0,
  discount2 numeric(5,2) DEFAULT 0,
  discount3 numeric(5,2) DEFAULT 0,
  discount4 numeric(5,2) DEFAULT 0,
  code text,
  counterpart text,
  final_price numeric(10,4),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE contract_document_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract document rows"
ON contract_document_rows FOR SELECT
USING (document_id IN (
  SELECT id FROM contract_documents WHERE company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
));

CREATE POLICY "Users can manage contract document rows"
ON contract_document_rows FOR ALL
USING (document_id IN (
  SELECT id FROM contract_documents WHERE company_id IN (
    SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
  )
));
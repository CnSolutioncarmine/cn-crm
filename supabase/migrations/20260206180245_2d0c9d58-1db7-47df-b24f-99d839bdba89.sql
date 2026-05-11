-- Drop the existing check constraint and add 'article' as valid category
ALTER TABLE contract_default_clauses DROP CONSTRAINT IF EXISTS contract_default_clauses_category_check;

ALTER TABLE contract_default_clauses ADD CONSTRAINT contract_default_clauses_category_check 
  CHECK (category IN ('included', 'paid', 'article'));
-- Add contract_clauses column to contracts table
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS 
  contract_clauses JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN contracts.contract_clauses IS 
  'Array di clausole contrattuali con stato enabled/disabled';
-- Add new fields to ai_learned_solutions for training center
ALTER TABLE ai_learned_solutions 
ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT 'ticket_learning' 
  CHECK (source_type IN ('ticket_learning', 'manual_training', 'imported', 'chat_feedback'));

ALTER TABLE ai_learned_solutions 
ADD COLUMN IF NOT EXISTS source_import_id UUID;

ALTER TABLE ai_learned_solutions 
ADD COLUMN IF NOT EXISTS created_by UUID;

ALTER TABLE ai_learned_solutions 
ADD COLUMN IF NOT EXISTS validation_notes TEXT;

-- Create table to track import jobs
CREATE TABLE IF NOT EXISTS ai_import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT CHECK (file_type IN ('csv', 'xlsx', 'xls')),
  column_mapping JSONB,
  total_rows INTEGER DEFAULT 0,
  processed_rows INTEGER DEFAULT 0,
  solutions_created INTEGER DEFAULT 0,
  solutions_updated INTEGER DEFAULT 0,
  skipped_rows INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error_log JSONB,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- Enable RLS on ai_import_jobs
ALTER TABLE ai_import_jobs ENABLE ROW LEVEL SECURITY;

-- RLS policies for ai_import_jobs - same company access
CREATE POLICY "Users can view import jobs from their company"
  ON ai_import_jobs FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM company_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can create import jobs for their company"
  ON ai_import_jobs FOR INSERT
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM company_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update import jobs from their company"
  ON ai_import_jobs FOR UPDATE
  USING (
    company_id IN (
      SELECT company_id FROM company_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_ai_import_jobs_company_id ON ai_import_jobs(company_id);
CREATE INDEX IF NOT EXISTS idx_ai_import_jobs_status ON ai_import_jobs(status);
CREATE INDEX IF NOT EXISTS idx_ai_learned_solutions_source_type ON ai_learned_solutions(source_type);
CREATE INDEX IF NOT EXISTS idx_ai_learned_solutions_is_verified ON ai_learned_solutions(is_verified);
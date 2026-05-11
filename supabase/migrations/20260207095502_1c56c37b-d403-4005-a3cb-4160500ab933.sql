-- Create table for error reports from customers about AI responses
CREATE TABLE public.ai_message_error_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.customer_ai_conversations(id) ON DELETE CASCADE,
  message_id TEXT,
  message_content TEXT NOT NULL,
  issue_type TEXT CHECK (issue_type IN ('incorrect_info', 'wrong_coverage', 'rude_response', 'other')),
  customer_description TEXT,
  customer_email TEXT,
  reviewed BOOLEAN DEFAULT false,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  resolution_notes TEXT,
  company_id UUID REFERENCES public.companies(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ai_message_error_reports ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can insert (customers don't have auth)
CREATE POLICY "Anyone can report errors" 
ON public.ai_message_error_reports 
FOR INSERT 
WITH CHECK (true);

-- Policy: Company users can read their company's reports
CREATE POLICY "Company users can view reports" 
ON public.ai_message_error_reports 
FOR SELECT 
USING (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Policy: Company users can update (mark as reviewed)
CREATE POLICY "Company users can update reports" 
ON public.ai_message_error_reports 
FOR UPDATE 
USING (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Add index for faster queries
CREATE INDEX idx_ai_error_reports_company ON public.ai_message_error_reports(company_id);
CREATE INDEX idx_ai_error_reports_reviewed ON public.ai_message_error_reports(reviewed) WHERE reviewed = false;
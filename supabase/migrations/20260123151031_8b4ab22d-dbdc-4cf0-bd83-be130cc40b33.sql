-- Create table for employee invitations
CREATE TABLE public.employee_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  role TEXT DEFAULT 'user',
  invited_by UUID,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for fast token lookup
CREATE INDEX idx_employee_invitations_token ON public.employee_invitations(token);
CREATE INDEX idx_employee_invitations_employee_id ON public.employee_invitations(employee_id);

-- Enable RLS
ALTER TABLE public.employee_invitations ENABLE ROW LEVEL SECURITY;

-- HR/Admin can manage invitations for their company
CREATE POLICY "HR can manage invitations"
ON public.employee_invitations FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr')
  )
  AND company_id IN (
    SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()
  )
);

-- Allow anonymous access for token validation (needed for invitation acceptance)
CREATE POLICY "Anyone can read invitation by token"
ON public.employee_invitations FOR SELECT TO anon
USING (true);
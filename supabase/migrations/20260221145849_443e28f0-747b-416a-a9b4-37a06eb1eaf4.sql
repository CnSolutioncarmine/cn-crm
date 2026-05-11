
-- Create checklist_templates table
CREATE TABLE public.checklist_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  ticket_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  label TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id, ticket_type, item_id)
);

-- Enable RLS
ALTER TABLE public.checklist_templates ENABLE ROW LEVEL SECURITY;

-- Read: authenticated users of the same company
CREATE POLICY "Users can view checklist templates of their company"
ON public.checklist_templates
FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Insert: company admins only
CREATE POLICY "Company admins can create checklist templates"
ON public.checklist_templates
FOR INSERT
TO authenticated
WITH CHECK (public.is_company_admin(auth.uid(), company_id));

-- Update: company admins only
CREATE POLICY "Company admins can update checklist templates"
ON public.checklist_templates
FOR UPDATE
TO authenticated
USING (public.is_company_admin(auth.uid(), company_id));

-- Delete: company admins only
CREATE POLICY "Company admins can delete checklist templates"
ON public.checklist_templates
FOR DELETE
TO authenticated
USING (public.is_company_admin(auth.uid(), company_id));

-- Index for fast lookup
CREATE INDEX idx_checklist_templates_company_type ON public.checklist_templates(company_id, ticket_type);

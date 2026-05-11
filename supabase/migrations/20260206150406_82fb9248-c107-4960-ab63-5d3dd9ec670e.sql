-- Create enum for policy types
CREATE TYPE ai_policy_type AS ENUM ('instruction', 'restriction', 'escalation', 'response_template');

-- Create table for AI chat policies
CREATE TABLE public.ai_chat_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,
  
  -- Conditions for when policy applies
  applies_to_contract_types TEXT[] DEFAULT NULL,
  applies_to_contract_status TEXT[] DEFAULT NULL,
  applies_to_brands TEXT[] DEFAULT NULL,
  applies_to_models TEXT[] DEFAULT NULL,
  applies_to_serials TEXT[] DEFAULT NULL,
  
  -- Policy rule content
  policy_type ai_policy_type NOT NULL,
  policy_content TEXT NOT NULL,
  category TEXT DEFAULT 'generale',
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.ai_chat_policies ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can manage policies for their company
CREATE POLICY "Users can view policies for their company"
ON public.ai_chat_policies
FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can create policies for their company"
ON public.ai_chat_policies
FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update policies for their company"
ON public.ai_chat_policies
FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete policies for their company"
ON public.ai_chat_policies
FOR DELETE
USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Create index for faster queries
CREATE INDEX idx_ai_chat_policies_company ON public.ai_chat_policies(company_id);
CREATE INDEX idx_ai_chat_policies_active ON public.ai_chat_policies(company_id, is_active);

-- Create trigger for updated_at
CREATE TRIGGER update_ai_chat_policies_updated_at
BEFORE UPDATE ON public.ai_chat_policies
FOR EACH ROW
EXECUTE FUNCTION public.update_remote_agents_updated_at();
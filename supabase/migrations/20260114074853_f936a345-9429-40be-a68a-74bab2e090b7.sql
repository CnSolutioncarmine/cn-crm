-- Create table for ticket response templates
CREATE TABLE public.ticket_response_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'generale',
  content TEXT NOT NULL,
  shortcut TEXT,
  is_active BOOLEAN DEFAULT true,
  usage_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ticket_response_templates ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view templates of their company"
ON public.ticket_response_templates FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create templates for their company"
ON public.ticket_response_templates FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update templates of their company"
ON public.ticket_response_templates FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete templates of their company"
ON public.ticket_response_templates FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_ticket_response_templates_updated_at
BEFORE UPDATE ON public.ticket_response_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
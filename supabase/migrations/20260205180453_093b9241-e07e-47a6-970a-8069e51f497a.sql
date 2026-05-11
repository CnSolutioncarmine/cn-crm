
-- Create PDF template types enum
CREATE TYPE public.pdf_template_type AS ENUM (
  'contract_rental',
  'contract_maintenance', 
  'contract_cost_copy',
  'delivery_report',
  'signed_contract',
  'quote',
  'invoice',
  'custom'
);

-- Create PDF templates table
CREATE TABLE public.pdf_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  template_type public.pdf_template_type NOT NULL DEFAULT 'custom',
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  
  -- Layout configuration (JSON structure for drag-drop elements)
  layout_config JSONB NOT NULL DEFAULT '{"elements": [], "pageSettings": {}}',
  
  -- Style configuration
  style_config JSONB NOT NULL DEFAULT '{
    "primaryColor": "#2962FF",
    "secondaryColor": "#1E40AF",
    "textColor": "#1E1E1E",
    "mutedColor": "#666666",
    "headerBgColor": "#F5F5F5",
    "borderColor": "#E5E5E5",
    "fontFamily": "helvetica",
    "fontSize": {"title": 14, "header": 11, "body": 9, "small": 7}
  }',
  
  -- Header/Footer configuration
  header_config JSONB DEFAULT '{"showLogo": true, "showContractNumber": true, "customText": ""}',
  footer_config JSONB DEFAULT '{"showPageNumbers": true, "showSignatureBox": true, "customText": ""}',
  
  -- Metadata
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create PDF template modules (reusable blocks)
CREATE TABLE public.pdf_template_modules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  module_type TEXT NOT NULL, -- 'header', 'section', 'table', 'text', 'signature', 'custom'
  config JSONB NOT NULL DEFAULT '{}',
  is_system BOOLEAN DEFAULT false, -- System modules cannot be deleted
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create template assignments (which template to use for which document type)
CREATE TABLE public.pdf_template_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.pdf_templates(id) ON DELETE CASCADE,
  template_type public.pdf_template_type NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE, -- Optional: client-specific assignment
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure unique assignment per type per company (or per client)
  UNIQUE(company_id, template_type, client_id)
);

-- Enable RLS
ALTER TABLE public.pdf_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdf_template_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdf_template_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for pdf_templates
CREATE POLICY "Users can view templates for their company" 
ON public.pdf_templates FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert templates for their company" 
ON public.pdf_templates FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update templates for their company" 
ON public.pdf_templates FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete templates for their company" 
ON public.pdf_templates FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- RLS Policies for pdf_template_modules
CREATE POLICY "Users can view modules for their company" 
ON public.pdf_template_modules FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()) OR is_system = true);

CREATE POLICY "Users can insert modules for their company" 
ON public.pdf_template_modules FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update modules for their company" 
ON public.pdf_template_modules FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()) AND is_system = false);

CREATE POLICY "Users can delete modules for their company" 
ON public.pdf_template_modules FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()) AND is_system = false);

-- RLS Policies for pdf_template_assignments
CREATE POLICY "Users can view assignments for their company" 
ON public.pdf_template_assignments FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert assignments for their company" 
ON public.pdf_template_assignments FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update assignments for their company" 
ON public.pdf_template_assignments FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete assignments for their company" 
ON public.pdf_template_assignments FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_pdf_templates_updated_at
BEFORE UPDATE ON public.pdf_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_pdf_template_modules_updated_at
BEFORE UPDATE ON public.pdf_template_modules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default system modules
INSERT INTO public.pdf_template_modules (name, description, module_type, is_system, config) VALUES
('Header con Logo', 'Intestazione standard con logo aziendale', 'header', true, '{"showLogo": true, "showSlogan": true}'),
('Dati Cliente', 'Blocco con informazioni cliente', 'section', true, '{"fields": ["company_name", "vat_number", "address", "email"]}'),
('Tabella Macchine', 'Elenco apparecchiature con contatori', 'table', true, '{"columns": ["brand", "model", "serial", "readings"]}'),
('Condizioni Economiche', 'Sezione prezzi e canoni', 'section', true, '{"showFees": true, "showCopies": true}'),
('Clausole', 'Sezione clausole contrattuali', 'section', true, '{"showIncluded": true, "showPaid": true}'),
('Box Firma', 'Area firma e timbro cliente', 'signature', true, '{"showDate": true, "showStamp": true}'),
('Testo Libero', 'Blocco di testo personalizzabile', 'text', true, '{"content": ""}'),
('Separatore', 'Linea di separazione', 'custom', true, '{"style": "line"}');

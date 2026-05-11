-- Invoice Templates System
CREATE TABLE public.invoice_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  template_type TEXT NOT NULL DEFAULT 'pdf', -- 'pdf', 'email'
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  
  -- PDF Layout Settings
  layout_style TEXT DEFAULT 'modern', -- 'modern', 'classic', 'minimal', 'corporate'
  
  -- Header settings
  header_bg_color TEXT DEFAULT '#0f172a',
  header_text_color TEXT DEFAULT '#ffffff',
  header_accent_color TEXT DEFAULT '#eab308',
  show_company_logo BOOLEAN DEFAULT true,
  logo_position TEXT DEFAULT 'left', -- 'left', 'center', 'right'
  logo_size TEXT DEFAULT 'medium', -- 'small', 'medium', 'large'
  
  -- Body settings
  primary_color TEXT DEFAULT '#1e40af',
  secondary_color TEXT DEFAULT '#64748b',
  text_color TEXT DEFAULT '#1e293b',
  background_color TEXT DEFAULT '#ffffff',
  table_header_color TEXT DEFAULT '#0f172a',
  table_stripe_color TEXT DEFAULT '#f1f5f9',
  
  -- Typography
  font_family TEXT DEFAULT 'helvetica', -- 'helvetica', 'times', 'courier'
  title_font_size INTEGER DEFAULT 24,
  body_font_size INTEGER DEFAULT 9,
  
  -- Content visibility
  show_vat_number BOOLEAN DEFAULT true,
  show_fiscal_code BOOLEAN DEFAULT true,
  show_sdi BOOLEAN DEFAULT true,
  show_pec BOOLEAN DEFAULT true,
  show_payment_terms BOOLEAN DEFAULT true,
  show_due_date BOOLEAN DEFAULT true,
  show_period_reference BOOLEAN DEFAULT true,
  show_notes BOOLEAN DEFAULT true,
  show_footer BOOLEAN DEFAULT true,
  
  -- Custom content
  header_text TEXT,
  footer_text TEXT,
  terms_and_conditions TEXT,
  payment_instructions TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID
);

-- Email Templates for Invoices
CREATE TABLE public.invoice_email_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  email_type TEXT NOT NULL DEFAULT 'invoice', -- 'invoice', 'reminder', 'receipt'
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  
  -- Email content
  subject TEXT NOT NULL DEFAULT 'Fattura n. {{invoice_number}} - {{company_name}}',
  body_html TEXT NOT NULL DEFAULT '<p>Gentile {{client_name}},</p><p>In allegato la fattura n. {{invoice_number}} del {{invoice_date}}.</p><p>Importo: {{total_amount}}</p><p>Scadenza: {{due_date}}</p><p>Cordiali saluti,<br>{{company_name}}</p>',
  body_plain TEXT,
  
  -- Sender settings
  from_name TEXT,
  from_email TEXT,
  reply_to TEXT,
  cc_emails TEXT[],
  bcc_emails TEXT[],
  
  -- Attachments
  attach_pdf BOOLEAN DEFAULT true,
  pdf_template_id UUID REFERENCES public.invoice_templates(id),
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID
);

-- Client-specific template assignments
CREATE TABLE public.client_template_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  pdf_template_id UUID REFERENCES public.invoice_templates(id) ON DELETE SET NULL,
  email_template_id UUID REFERENCES public.invoice_email_templates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(client_id)
);

-- Enable RLS
ALTER TABLE public.invoice_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_template_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for invoice_templates
CREATE POLICY "Users can view invoice templates for their company"
ON public.invoice_templates FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create invoice templates for their company"
ON public.invoice_templates FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update invoice templates for their company"
ON public.invoice_templates FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete invoice templates for their company"
ON public.invoice_templates FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- RLS Policies for invoice_email_templates
CREATE POLICY "Users can view email templates for their company"
ON public.invoice_email_templates FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create email templates for their company"
ON public.invoice_email_templates FOR INSERT
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update email templates for their company"
ON public.invoice_email_templates FOR UPDATE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete email templates for their company"
ON public.invoice_email_templates FOR DELETE
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- RLS Policies for client_template_assignments
CREATE POLICY "Users can view client template assignments for their company"
ON public.client_template_assignments FOR SELECT
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can manage client template assignments for their company"
ON public.client_template_assignments FOR ALL
USING (
  company_id IN (
    SELECT company_id FROM public.company_memberships 
    WHERE user_id = auth.uid()
  )
);

-- Indexes
CREATE INDEX idx_invoice_templates_company ON public.invoice_templates(company_id);
CREATE INDEX idx_invoice_templates_type ON public.invoice_templates(template_type);
CREATE INDEX idx_invoice_email_templates_company ON public.invoice_email_templates(company_id);
CREATE INDEX idx_client_template_assignments_client ON public.client_template_assignments(client_id);

-- Function to ensure only one default template per company/type
CREATE OR REPLACE FUNCTION public.ensure_single_default_template()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.invoice_templates 
    SET is_default = false 
    WHERE company_id = NEW.company_id 
      AND template_type = NEW.template_type 
      AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER ensure_single_default_pdf_template
BEFORE INSERT OR UPDATE ON public.invoice_templates
FOR EACH ROW
EXECUTE FUNCTION public.ensure_single_default_template();

-- Same for email templates
CREATE OR REPLACE FUNCTION public.ensure_single_default_email_template()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.invoice_email_templates 
    SET is_default = false 
    WHERE company_id = NEW.company_id 
      AND email_type = NEW.email_type 
      AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER ensure_single_default_email_template
BEFORE INSERT OR UPDATE ON public.invoice_email_templates
FOR EACH ROW
EXECUTE FUNCTION public.ensure_single_default_email_template();

-- Update timestamp triggers
CREATE TRIGGER update_invoice_templates_updated_at
BEFORE UPDATE ON public.invoice_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_invoice_email_templates_updated_at
BEFORE UPDATE ON public.invoice_email_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_template_assignments_updated_at
BEFORE UPDATE ON public.client_template_assignments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
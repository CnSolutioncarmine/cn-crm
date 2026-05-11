
-- PDF Visual Editor Templates
CREATE TABLE public.pdf_visual_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'custom',
  pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  variables_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pdf_visual_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own company visual templates"
ON public.pdf_visual_templates FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can create visual templates for own company"
ON public.pdf_visual_templates FOR INSERT
TO authenticated
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update own company visual templates"
ON public.pdf_visual_templates FOR UPDATE
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete own company visual templates"
ON public.pdf_visual_templates FOR DELETE
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE TRIGGER update_pdf_visual_templates_updated_at
BEFORE UPDATE ON public.pdf_visual_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- PDF Visual Template Versions (history)
CREATE TABLE public.pdf_visual_template_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.pdf_visual_templates(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  pages JSONB NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pdf_visual_template_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own company template versions"
ON public.pdf_visual_template_versions FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.pdf_visual_templates t
  WHERE t.id = template_id
  AND public.user_belongs_to_company(auth.uid(), t.company_id)
));

CREATE POLICY "Users can create template versions for own company"
ON public.pdf_visual_template_versions FOR INSERT
TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.pdf_visual_templates t
  WHERE t.id = template_id
  AND public.user_belongs_to_company(auth.uid(), t.company_id)
));


-- Phase 2: Field rules/conditions stored in element metadata (no new table needed, uses JSONB in pages)
-- Phase 3: Compilations and signatures
CREATE TABLE public.pdf_template_compilations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.pdf_visual_templates(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id),
  compiled_by UUID,
  client_id UUID REFERENCES public.clients(id),
  status TEXT NOT NULL DEFAULT 'draft',
  field_values JSONB NOT NULL DEFAULT '{}',
  compiled_pages JSONB,
  pdf_url TEXT,
  notes TEXT,
  expires_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pdf_template_compilations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage compilations for their company"
  ON public.pdf_template_compilations FOR ALL
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE TABLE public.pdf_template_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  compilation_id UUID NOT NULL REFERENCES public.pdf_template_compilations(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id),
  signer_name TEXT NOT NULL,
  signer_email TEXT,
  signer_role TEXT DEFAULT 'firmatario',
  sign_order INTEGER DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  signature_data TEXT,
  signature_ip TEXT,
  signature_device TEXT,
  signed_at TIMESTAMPTZ,
  token TEXT DEFAULT encode(gen_random_bytes(32), 'hex'),
  token_expires_at TIMESTAMPTZ DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pdf_template_signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage signatures for their company"
  ON public.pdf_template_signatures FOR ALL
  USING (public.user_belongs_to_company(auth.uid(), company_id))
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- Allow public access via token for signing
CREATE POLICY "Signers can view and update via token"
  ON public.pdf_template_signatures FOR UPDATE
  USING (token IS NOT NULL AND token_expires_at > now() AND status = 'pending')
  WITH CHECK (token IS NOT NULL AND token_expires_at > now() AND status = 'pending');

-- Phase 4: Favorites and enhanced versioning
CREATE TABLE public.pdf_template_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.pdf_visual_templates(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(template_id, user_id)
);

ALTER TABLE public.pdf_template_favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own favorites"
  ON public.pdf_template_favorites FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Add tags and metadata to visual templates
ALTER TABLE public.pdf_visual_templates 
  ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_compiled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS compile_count INTEGER DEFAULT 0;

-- Trigger for updated_at on compilations
CREATE TRIGGER update_pdf_template_compilations_updated_at
  BEFORE UPDATE ON public.pdf_template_compilations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

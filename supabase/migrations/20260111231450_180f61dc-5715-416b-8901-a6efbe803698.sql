-- ENUM types for website quotes and projects
CREATE TYPE public.website_type AS ENUM ('vetrina', 'ecommerce', 'landing_page', 'portale_custom');
CREATE TYPE public.website_package AS ENUM ('base', 'advanced', 'premium');
CREATE TYPE public.website_quote_status AS ENUM ('bozza', 'inviato', 'accettato', 'rifiutato', 'progetto');
CREATE TYPE public.website_project_status AS ENUM ('attesa_materiali', 'in_lavorazione', 'revisione_cliente', 'completato', 'online');

-- Website Quotes table
CREATE TABLE public.website_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  quote_number TEXT NOT NULL,
  website_type website_type NOT NULL DEFAULT 'vetrina',
  package website_package NOT NULL DEFAULT 'base',
  pages_included INTEGER NOT NULL DEFAULT 5,
  features JSONB DEFAULT '{}',
  estimated_days INTEGER DEFAULT 30,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  annual_fee NUMERIC(10,2) DEFAULT 0,
  technical_notes TEXT,
  status website_quote_status NOT NULL DEFAULT 'bozza',
  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  rejection_reason TEXT,
  valid_until DATE,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Website Projects table
CREATE TABLE public.website_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  quote_id UUID REFERENCES public.website_quotes(id) ON DELETE SET NULL,
  project_name TEXT NOT NULL,
  status website_project_status NOT NULL DEFAULT 'attesa_materiali',
  assigned_team JSONB DEFAULT '[]',
  start_date DATE,
  estimated_end_date DATE,
  actual_end_date DATE,
  domain TEXT,
  hosting_provider TEXT,
  notes TEXT,
  materials_completion_percent INTEGER DEFAULT 0,
  last_material_update TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Website Materials table (structured form data)
CREATE TABLE public.website_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.website_projects(id) ON DELETE CASCADE NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  
  -- Branding section
  logo_url TEXT,
  brand_guidelines_url TEXT,
  brand_colors JSONB DEFAULT '[]',
  preferred_fonts TEXT[],
  
  -- Content section
  content_home TEXT,
  content_about TEXT,
  content_services TEXT,
  content_contacts TEXT,
  content_files JSONB DEFAULT '[]',
  
  -- Technical data
  domain TEXT,
  has_hosting BOOLEAN DEFAULT false,
  hosting_provider TEXT,
  email_addresses JSONB DEFAULT '[]',
  email_provider TEXT,
  
  -- Sensitive credentials (encrypted/protected)
  hosting_credentials JSONB,
  domain_credentials JSONB,
  cms_credentials JSONB,
  
  -- Company info
  company_address TEXT,
  company_phone TEXT,
  company_email TEXT,
  social_networks JSONB DEFAULT '{}',
  google_maps_link TEXT,
  vat_number TEXT,
  
  -- Media
  media_images JSONB DEFAULT '[]',
  media_videos JSONB DEFAULT '[]',
  marketing_materials JSONB DEFAULT '[]',
  
  -- Tracking
  completion_sections JSONB DEFAULT '{}',
  last_updated_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(project_id)
);

-- Indexes
CREATE INDEX idx_website_quotes_client ON public.website_quotes(client_id);
CREATE INDEX idx_website_quotes_company ON public.website_quotes(company_id);
CREATE INDEX idx_website_quotes_status ON public.website_quotes(status);
CREATE INDEX idx_website_projects_client ON public.website_projects(client_id);
CREATE INDEX idx_website_projects_status ON public.website_projects(status);
CREATE INDEX idx_website_materials_project ON public.website_materials(project_id);

-- Updated_at trigger function (reuse if exists)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_website_quotes_updated_at
  BEFORE UPDATE ON public.website_quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_website_projects_updated_at
  BEFORE UPDATE ON public.website_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_website_materials_updated_at
  BEFORE UPDATE ON public.website_materials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies
ALTER TABLE public.website_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_materials ENABLE ROW LEVEL SECURITY;

-- Website Quotes policies
CREATE POLICY "Admin can manage website quotes"
  ON public.website_quotes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.company_memberships cm
      WHERE cm.user_id = auth.uid()
      AND cm.company_id = website_quotes.company_id
      AND cm.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Customers can view their website quotes"
  ON public.website_quotes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
      AND cu.client_id = website_quotes.client_id
    )
  );

-- Website Projects policies
CREATE POLICY "Admin can manage website projects"
  ON public.website_projects FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.company_memberships cm
      WHERE cm.user_id = auth.uid()
      AND cm.company_id = website_projects.company_id
      AND cm.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Customers can view their website projects"
  ON public.website_projects FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
      AND cu.client_id = website_projects.client_id
    )
  );

-- Website Materials policies
CREATE POLICY "Admin can manage website materials"
  ON public.website_materials FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.website_projects wp
      JOIN public.company_memberships cm ON cm.company_id = wp.company_id
      WHERE wp.id = website_materials.project_id
      AND cm.user_id = auth.uid()
      AND cm.role IN ('admin', 'owner')
    )
  );

CREATE POLICY "Customers can view and update their website materials"
  ON public.website_materials FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
      AND cu.client_id = website_materials.client_id
    )
  );

CREATE POLICY "Customers can update their website materials"
  ON public.website_materials FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
      AND cu.client_id = website_materials.client_id
    )
  );

-- Storage bucket for website materials
INSERT INTO storage.buckets (id, name, public) VALUES ('website-materials', 'website-materials', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Admin can manage website materials files"
  ON storage.objects FOR ALL
  USING (bucket_id = 'website-materials' AND (
    EXISTS (
      SELECT 1 FROM public.company_memberships cm
      WHERE cm.user_id = auth.uid()
      AND cm.role IN ('admin', 'owner')
    )
  ));

CREATE POLICY "Customers can upload to their project folder"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'website-materials' AND (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
    )
  ));

CREATE POLICY "Customers can view their project files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'website-materials' AND (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.user_id = auth.uid()
    )
  ));

-- Enable realtime for materials (notify admin when client updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.website_materials;
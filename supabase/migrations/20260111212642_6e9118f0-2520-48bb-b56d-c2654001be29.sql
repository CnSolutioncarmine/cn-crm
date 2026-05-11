-- =============================================
-- CLIENT CONTACTS TABLE
-- =============================================
CREATE TABLE public.client_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  mobile TEXT,
  role TEXT,
  department TEXT,
  is_primary BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.client_contacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view contacts of clients in their companies"
ON public.client_contacts FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_contacts.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can insert contacts for clients in their companies"
ON public.client_contacts FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_contacts.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can update contacts of clients in their companies"
ON public.client_contacts FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_contacts.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can delete contacts of clients in their companies"
ON public.client_contacts FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_contacts.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

-- Indexes
CREATE INDEX idx_client_contacts_client_id ON public.client_contacts(client_id);

-- =============================================
-- CLIENT INTERACTIONS TABLE
-- =============================================
CREATE TABLE public.client_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  interaction_type TEXT NOT NULL CHECK (interaction_type IN ('call', 'email', 'meeting', 'note', 'visit')),
  subject TEXT NOT NULL,
  description TEXT,
  outcome TEXT,
  duration_minutes INTEGER,
  scheduled_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  contact_id UUID REFERENCES public.client_contacts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.client_interactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view interactions in their companies"
ON public.client_interactions FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can insert interactions in their companies"
ON public.client_interactions FOR INSERT
WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can update interactions in their companies"
ON public.client_interactions FOR UPDATE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can delete interactions in their companies"
ON public.client_interactions FOR DELETE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

-- Indexes
CREATE INDEX idx_client_interactions_client_id ON public.client_interactions(client_id);
CREATE INDEX idx_client_interactions_company_id ON public.client_interactions(company_id);
CREATE INDEX idx_client_interactions_created_at ON public.client_interactions(created_at DESC);

-- =============================================
-- CLIENT TAGS TABLE
-- =============================================
CREATE TABLE public.client_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.client_tags ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view tags in their companies"
ON public.client_tags FOR SELECT
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can insert tags in their companies"
ON public.client_tags FOR INSERT
WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can update tags in their companies"
ON public.client_tags FOR UPDATE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Users can delete tags in their companies"
ON public.client_tags FOR DELETE
USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

-- Indexes
CREATE INDEX idx_client_tags_company_id ON public.client_tags(company_id);

-- =============================================
-- CLIENT TAG ASSIGNMENTS TABLE
-- =============================================
CREATE TABLE public.client_tag_assignments (
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  tag_id UUID REFERENCES public.client_tags(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (client_id, tag_id)
);

-- Enable RLS
ALTER TABLE public.client_tag_assignments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view tag assignments for clients in their companies"
ON public.client_tag_assignments FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_tag_assignments.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can insert tag assignments for clients in their companies"
ON public.client_tag_assignments FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_tag_assignments.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

CREATE POLICY "Users can delete tag assignments for clients in their companies"
ON public.client_tag_assignments FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.clients c
    WHERE c.id = client_tag_assignments.client_id
    AND c.company_id IN (SELECT public.get_user_companies(auth.uid()))
  )
);

-- Indexes
CREATE INDEX idx_client_tag_assignments_client_id ON public.client_tag_assignments(client_id);
CREATE INDEX idx_client_tag_assignments_tag_id ON public.client_tag_assignments(tag_id);

-- =============================================
-- UPDATE TRIGGERS
-- =============================================
CREATE TRIGGER update_client_contacts_updated_at
BEFORE UPDATE ON public.client_contacts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
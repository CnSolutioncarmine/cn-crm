-- Tabella per comunicazioni/notizie ai clienti
CREATE TABLE public.customer_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT DEFAULT 'generale',
  priority TEXT DEFAULT 'normale',
  target_all_clients BOOLEAN DEFAULT true,
  target_client_ids UUID[] DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  published_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indice per query efficienti
CREATE INDEX idx_customer_announcements_company ON public.customer_announcements(company_id);
CREATE INDEX idx_customer_announcements_active ON public.customer_announcements(is_active, published_at DESC);

-- Abilita RLS
ALTER TABLE public.customer_announcements ENABLE ROW LEVEL SECURITY;

-- Policy per clienti (customer_users) - vedono solo annunci attivi e non scaduti
CREATE POLICY "Customers can view active announcements"
ON public.customer_announcements FOR SELECT
USING (
  is_active = true 
  AND (expires_at IS NULL OR expires_at > now())
  AND (
    target_all_clients = true 
    OR auth.uid() IN (
      SELECT cu.user_id FROM public.customer_users cu 
      WHERE cu.client_id = ANY(target_client_ids)
    )
  )
);

-- Policy per admin azienda - gestione completa
CREATE POLICY "Company members can manage announcements"
ON public.customer_announcements FOR ALL
USING (
  company_id IN (
    SELECT cm.company_id FROM public.company_memberships cm 
    WHERE cm.user_id = auth.uid()
  )
)
WITH CHECK (
  company_id IN (
    SELECT cm.company_id FROM public.company_memberships cm 
    WHERE cm.user_id = auth.uid()
  )
);
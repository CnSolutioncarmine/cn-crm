-- Bucket per allegati foto chat cliente
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-chat-attachments',
  'customer-chat-attachments',
  true,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO NOTHING;

-- Policy: chiunque può caricare (chat pubblica)
CREATE POLICY "Public can upload chat attachments"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id = 'customer-chat-attachments');

-- Policy: chiunque può leggere
CREATE POLICY "Public can read chat attachments"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'customer-chat-attachments');

-- Tabella template pacchetti assistenza
CREATE TABLE public.assistance_package_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  features TEXT[] DEFAULT '{}',
  price_display TEXT,
  is_highlighted BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- RLS per assistance_package_templates
ALTER TABLE public.assistance_package_templates ENABLE ROW LEVEL SECURITY;

-- Policy: lettura pubblica per widget chat (anon)
CREATE POLICY "Public can read active packages"
ON public.assistance_package_templates FOR SELECT TO anon, authenticated
USING (is_active = true);

-- Policy: gestione per admin/hr autenticati
CREATE POLICY "Admins can manage packages"
ON public.assistance_package_templates FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr')
  )
);

-- Trigger per updated_at
CREATE TRIGGER update_assistance_package_templates_updated_at
BEFORE UPDATE ON public.assistance_package_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
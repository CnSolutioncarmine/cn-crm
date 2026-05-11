-- Tabella per le foto degli interventi
CREATE TABLE IF NOT EXISTS ticket_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  photo_type TEXT NOT NULL CHECK (photo_type IN ('before', 'after', 'during', 'issue', 'solution')),
  photo_url TEXT NOT NULL,
  description TEXT,
  taken_at TIMESTAMPTZ DEFAULT now(),
  taken_by UUID REFERENCES auth.users(id),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabella per le firme digitali
CREATE TABLE IF NOT EXISTS ticket_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  signature_url TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  signer_role TEXT,
  signer_email TEXT,
  signed_at TIMESTAMPTZ DEFAULT now(),
  ip_address TEXT,
  device_info TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabella per i report generati
CREATE TABLE IF NOT EXISTS ticket_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  report_url TEXT NOT NULL,
  report_type TEXT DEFAULT 'intervention',
  generated_at TIMESTAMPTZ DEFAULT now(),
  generated_by UUID REFERENCES auth.users(id),
  sent_to_customer BOOLEAN DEFAULT false,
  sent_at TIMESTAMPTZ,
  customer_email TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indici per performance
CREATE INDEX IF NOT EXISTS idx_ticket_photos_ticket ON ticket_photos(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_signatures_ticket ON ticket_signatures(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_reports_ticket ON ticket_reports(ticket_id);

-- RLS policies
ALTER TABLE ticket_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_reports ENABLE ROW LEVEL SECURITY;

-- Policies per ticket_photos
CREATE POLICY "Users can view photos of their company tickets" ON ticket_photos
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert photos for their company tickets" ON ticket_photos
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can delete photos of their company tickets" ON ticket_photos
  FOR DELETE USING (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

-- Policies per ticket_signatures
CREATE POLICY "Users can view signatures of their company tickets" ON ticket_signatures
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert signatures for their company tickets" ON ticket_signatures
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

-- Policies per ticket_reports
CREATE POLICY "Users can view reports of their company tickets" ON ticket_reports
  FOR SELECT USING (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert reports for their company tickets" ON ticket_reports
  FOR INSERT WITH CHECK (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can update reports of their company tickets" ON ticket_reports
  FOR UPDATE USING (
    company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid())
  );

-- Storage buckets per foto e firme
INSERT INTO storage.buckets (id, name, public) 
VALUES ('ticket-photos', 'ticket-photos', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('ticket-signatures', 'ticket-signatures', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) 
VALUES ('ticket-reports', 'ticket-reports', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Authenticated users can upload ticket photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ticket-photos');

CREATE POLICY "Anyone can view ticket photos" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'ticket-photos');

CREATE POLICY "Authenticated users can delete ticket photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'ticket-photos');

CREATE POLICY "Authenticated users can upload signatures" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ticket-signatures');

CREATE POLICY "Anyone can view signatures" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'ticket-signatures');

CREATE POLICY "Authenticated users can upload reports" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ticket-reports');

CREATE POLICY "Anyone can view reports" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'ticket-reports');
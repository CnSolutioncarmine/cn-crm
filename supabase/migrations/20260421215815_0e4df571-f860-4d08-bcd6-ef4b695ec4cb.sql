
-- ============================================================
-- PRINTER QR LABEL TEMPLATES
-- ============================================================
CREATE TABLE public.printer_qr_label_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  format TEXT NOT NULL DEFAULT '6x6cm',
  width_mm NUMERIC NOT NULL DEFAULT 60,
  height_mm NUMERIC NOT NULL DEFAULT 60,
  bleed_mm NUMERIC NOT NULL DEFAULT 2,
  logo_url TEXT,
  brand_color TEXT NOT NULL DEFAULT '#004A93',
  title_text TEXT NOT NULL DEFAULT 'Hai un problema alla stampante?',
  subtitle_text TEXT NOT NULL DEFAULT 'Scansiona e apri assistenza',
  phone_text TEXT,
  qr_size_pct NUMERIC NOT NULL DEFAULT 55,
  show_short_code BOOLEAN NOT NULL DEFAULT true,
  layout JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.printer_qr_label_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company_select_templates" ON public.printer_qr_label_templates
  FOR SELECT USING (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_insert_templates" ON public.printer_qr_label_templates
  FOR INSERT WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_update_templates" ON public.printer_qr_label_templates
  FOR UPDATE USING (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_delete_templates" ON public.printer_qr_label_templates
  FOR DELETE USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE TRIGGER set_updated_at_printer_qr_label_templates
  BEFORE UPDATE ON public.printer_qr_label_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- PRINTER QR LABELS
-- ============================================================
CREATE TABLE public.printer_qr_labels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  created_by UUID,
  short_code TEXT NOT NULL UNIQUE,
  access_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'libero' CHECK (status IN ('libero','assegnato','disattivo')),
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_location_id UUID REFERENCES public.client_locations(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ,
  assigned_by UUID,
  template_id UUID REFERENCES public.printer_qr_label_templates(id) ON DELETE SET NULL,
  notes TEXT,
  last_scan_at TIMESTAMPTZ,
  scan_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_printer_qr_labels_company ON public.printer_qr_labels(company_id);
CREATE INDEX idx_printer_qr_labels_status ON public.printer_qr_labels(status);
CREATE INDEX idx_printer_qr_labels_machine ON public.printer_qr_labels(machine_id);

ALTER TABLE public.printer_qr_labels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company_select_qr_labels" ON public.printer_qr_labels
  FOR SELECT USING (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_insert_qr_labels" ON public.printer_qr_labels
  FOR INSERT WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_update_qr_labels" ON public.printer_qr_labels
  FOR UPDATE USING (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_delete_qr_labels" ON public.printer_qr_labels
  FOR DELETE USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE TRIGGER set_updated_at_printer_qr_labels
  BEFORE UPDATE ON public.printer_qr_labels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- PRINTER QR SCANS
-- ============================================================
CREATE TABLE public.printer_qr_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  qr_label_id UUID NOT NULL REFERENCES public.printer_qr_labels(id) ON DELETE CASCADE,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT,
  user_agent TEXT,
  country TEXT,
  city TEXT,
  referer TEXT
);
CREATE INDEX idx_printer_qr_scans_label ON public.printer_qr_scans(qr_label_id);
CREATE INDEX idx_printer_qr_scans_at ON public.printer_qr_scans(scanned_at DESC);

ALTER TABLE public.printer_qr_scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "company_select_scans" ON public.printer_qr_scans
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.printer_qr_labels l
      WHERE l.id = printer_qr_scans.qr_label_id
        AND public.user_belongs_to_company(auth.uid(), l.company_id)
    )
  );

-- ============================================================
-- PRINTER QR LABEL DOWNLOADS
-- ============================================================
CREATE TABLE public.printer_qr_label_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  qr_label_id UUID REFERENCES public.printer_qr_labels(id) ON DELETE SET NULL,
  batch JSONB,
  format TEXT,
  pages INT,
  downloaded_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.printer_qr_label_downloads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "company_select_downloads" ON public.printer_qr_label_downloads
  FOR SELECT USING (public.user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "company_insert_downloads" ON public.printer_qr_label_downloads
  FOR INSERT WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

-- ============================================================
-- PRINTER QR RATE LIMITS (per IP, public scope)
-- ============================================================
CREATE TABLE public.printer_qr_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  count INT NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.printer_qr_rate_limits ENABLE ROW LEVEL SECURITY;
-- No public policies: only SECURITY DEFINER RPCs touch this table.

-- ============================================================
-- FUNCTIONS
-- ============================================================

-- Generate unique short code (6 chars, no 0/O/1/I, retry on collision)
CREATE OR REPLACE FUNCTION public.generate_printer_qr_short_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alphabet TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code TEXT;
  i INT;
  exists_check BOOLEAN;
  attempts INT := 0;
BEGIN
  LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    SELECT EXISTS(SELECT 1 FROM public.printer_qr_labels WHERE short_code = code) INTO exists_check;
    IF NOT exists_check THEN
      RETURN code;
    END IF;
    attempts := attempts + 1;
    IF attempts > 50 THEN
      RAISE EXCEPTION 'Impossibile generare codice univoco';
    END IF;
  END LOOP;
END;
$$;

-- Generate secure token
CREATE OR REPLACE FUNCTION public.generate_printer_qr_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alphabet TEXT := 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  token TEXT := '';
  i INT;
BEGIN
  FOR i IN 1..32 LOOP
    token := token || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  END LOOP;
  RETURN token;
END;
$$;

-- Bulk create labels
CREATE OR REPLACE FUNCTION public.bulk_create_printer_qr_labels(
  p_count INT,
  p_template_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS SETOF public.printer_qr_labels
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id UUID;
  v_user_id UUID;
  i INT;
  v_record public.printer_qr_labels;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Non autenticato';
  END IF;

  SELECT company_id INTO v_company_id
  FROM public.user_company_assignments
  WHERE user_id = v_user_id
  LIMIT 1;

  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'Utente non assegnato a nessuna azienda';
  END IF;

  IF p_count < 1 OR p_count > 1000 THEN
    RAISE EXCEPTION 'Quantità non valida (1-1000)';
  END IF;

  FOR i IN 1..p_count LOOP
    INSERT INTO public.printer_qr_labels (
      company_id, created_by, short_code, access_token, status, template_id, notes
    ) VALUES (
      v_company_id,
      v_user_id,
      public.generate_printer_qr_short_code(),
      public.generate_printer_qr_token(),
      'libero',
      p_template_id,
      p_notes
    )
    RETURNING * INTO v_record;
    RETURN NEXT v_record;
  END LOOP;
  RETURN;
END;
$$;

-- Public resolve: returns minimal data for a QR scan
CREATE OR REPLACE FUNCTION public.resolve_printer_qr_public(p_short_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_label public.printer_qr_labels;
  v_machine RECORD;
  v_client RECORD;
  v_location RECORD;
  v_template RECORD;
BEGIN
  SELECT * INTO v_label FROM public.printer_qr_labels WHERE short_code = upper(p_short_code) LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false, 'reason', 'not_found');
  END IF;
  IF v_label.status = 'disattivo' THEN
    RETURN jsonb_build_object('found', false, 'reason', 'inactive', 'short_code', v_label.short_code);
  END IF;

  IF v_label.machine_id IS NOT NULL THEN
    SELECT id, brand, model, serial_number, machine_type
      INTO v_machine FROM public.machines WHERE id = v_label.machine_id;
  END IF;
  IF v_label.client_id IS NOT NULL THEN
    SELECT id, name INTO v_client FROM public.clients WHERE id = v_label.client_id;
  END IF;
  IF v_label.client_location_id IS NOT NULL THEN
    SELECT id, name, city INTO v_location FROM public.client_locations WHERE id = v_label.client_location_id;
  END IF;
  IF v_label.template_id IS NOT NULL THEN
    SELECT phone_text INTO v_template FROM public.printer_qr_label_templates WHERE id = v_label.template_id;
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'qr_id', v_label.id,
    'short_code', v_label.short_code,
    'status', v_label.status,
    'company_id', v_label.company_id,
    'machine', CASE WHEN v_machine.id IS NOT NULL THEN
      jsonb_build_object('id', v_machine.id, 'brand', v_machine.brand, 'model', v_machine.model, 'serial', v_machine.serial_number, 'type', v_machine.machine_type)
    ELSE NULL END,
    'client', CASE WHEN v_client.id IS NOT NULL THEN
      jsonb_build_object('id', v_client.id, 'name', v_client.name)
    ELSE NULL END,
    'location', CASE WHEN v_location.id IS NOT NULL THEN
      jsonb_build_object('id', v_location.id, 'name', v_location.name, 'city', v_location.city)
    ELSE NULL END,
    'support_phone', COALESCE(v_template.phone_text, NULL)
  );
END;
$$;

-- Log scan + increment counter (public)
CREATE OR REPLACE FUNCTION public.log_printer_qr_scan(
  p_short_code TEXT,
  p_ip_hash TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL,
  p_country TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_referer TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  SELECT id INTO v_id FROM public.printer_qr_labels WHERE short_code = upper(p_short_code) LIMIT 1;
  IF v_id IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.printer_qr_scans (qr_label_id, ip_hash, user_agent, country, city, referer)
  VALUES (v_id, p_ip_hash, p_user_agent, p_country, p_city, p_referer);
  UPDATE public.printer_qr_labels
    SET scan_count = scan_count + 1, last_scan_at = now()
    WHERE id = v_id;
END;
$$;

-- Verify rate limit (returns true if allowed)
CREATE OR REPLACE FUNCTION public.printer_qr_check_rate_limit(p_ip_hash TEXT, p_max INT DEFAULT 10, p_window_minutes INT DEFAULT 60)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.printer_qr_rate_limits;
BEGIN
  SELECT * INTO v_row FROM public.printer_qr_rate_limits WHERE ip_hash = p_ip_hash;
  IF NOT FOUND THEN
    INSERT INTO public.printer_qr_rate_limits (ip_hash, count, window_start) VALUES (p_ip_hash, 1, now());
    RETURN true;
  END IF;
  IF v_row.window_start < now() - (p_window_minutes || ' minutes')::interval THEN
    UPDATE public.printer_qr_rate_limits SET count = 1, window_start = now() WHERE ip_hash = p_ip_hash;
    RETURN true;
  END IF;
  IF v_row.count >= p_max THEN
    RETURN false;
  END IF;
  UPDATE public.printer_qr_rate_limits SET count = count + 1 WHERE ip_hash = p_ip_hash;
  RETURN true;
END;
$$;

-- Create ticket from QR (public, validates token)
CREATE OR REPLACE FUNCTION public.create_ticket_from_qr(
  p_short_code TEXT,
  p_token TEXT,
  p_problem_type TEXT,
  p_priority TEXT,
  p_description TEXT,
  p_requester_name TEXT,
  p_requester_phone TEXT,
  p_requester_email TEXT,
  p_preferred_window TEXT DEFAULT NULL,
  p_attachments JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_label public.printer_qr_labels;
  v_ticket_id UUID;
  v_ticket_number TEXT;
  v_year INT;
  v_seq INT;
  v_subject TEXT;
  v_full_desc TEXT;
  v_priority_enum public.ticket_priority;
BEGIN
  SELECT * INTO v_label FROM public.printer_qr_labels WHERE short_code = upper(p_short_code) LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'QR non trovato';
  END IF;
  IF v_label.access_token <> p_token THEN
    RAISE EXCEPTION 'Token non valido';
  END IF;
  IF v_label.status <> 'assegnato' THEN
    RAISE EXCEPTION 'QR non assegnato a una stampante';
  END IF;
  IF v_label.client_id IS NULL THEN
    RAISE EXCEPTION 'QR senza cliente associato';
  END IF;

  v_year := EXTRACT(YEAR FROM now())::INT;
  SELECT COALESCE(MAX(CAST(NULLIF(regexp_replace(ticket_number, '[^0-9]', '', 'g'), '') AS INT)), 0) + 1
    INTO v_seq
    FROM public.tickets
    WHERE company_id = v_label.company_id
      AND ticket_number LIKE 'T%/' || v_year::text;
  v_ticket_number := 'T' || lpad(v_seq::text, 5, '0') || '/' || v_year::text;

  v_subject := '[QR ' || v_label.short_code || '] ' || COALESCE(p_problem_type, 'Richiesta assistenza');

  v_full_desc := COALESCE(p_description, '') ||
    E'\n\n— Apertura via QR Code —' ||
    E'\nCodice QR: ' || v_label.short_code ||
    E'\nTipo problema: ' || COALESCE(p_problem_type, '-') ||
    CASE WHEN p_preferred_window IS NOT NULL THEN E'\nFascia preferita: ' || p_preferred_window ELSE '' END ||
    CASE WHEN jsonb_array_length(p_attachments) > 0 THEN
      E'\nAllegati:' || (
        SELECT string_agg(E'\n- ' || (a->>'url'), '') FROM jsonb_array_elements(p_attachments) a
      )
    ELSE '' END;

  v_priority_enum := CASE lower(COALESCE(p_priority, 'normal'))
    WHEN 'fermo macchina' THEN 'critica'::public.ticket_priority
    WHEN 'critica' THEN 'critica'::public.ticket_priority
    WHEN 'alta' THEN 'alta'::public.ticket_priority
    WHEN 'normale' THEN 'media'::public.ticket_priority
    WHEN 'media' THEN 'media'::public.ticket_priority
    WHEN 'bassa' THEN 'bassa'::public.ticket_priority
    ELSE 'media'::public.ticket_priority
  END;

  INSERT INTO public.tickets (
    company_id, client_id, machine_id, client_location_id, contract_id,
    ticket_number, subject, description, status, priority,
    channel, requester_name, requester_phone, requester_email
  ) VALUES (
    v_label.company_id, v_label.client_id, v_label.machine_id, v_label.client_location_id, v_label.contract_id,
    v_ticket_number, v_subject, v_full_desc, 'aperto', v_priority_enum,
    'qr_code', p_requester_name, p_requester_phone, p_requester_email
  ) RETURNING id INTO v_ticket_id;

  RETURN jsonb_build_object('ticket_id', v_ticket_id, 'ticket_number', v_ticket_number);
END;
$$;

-- ============================================================
-- STORAGE BUCKET: printer-qr-attachments (public)
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
  VALUES ('printer-qr-attachments', 'printer-qr-attachments', true)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read printer-qr-attachments"
ON storage.objects FOR SELECT
USING (bucket_id = 'printer-qr-attachments');

CREATE POLICY "Public upload printer-qr-attachments"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'printer-qr-attachments');

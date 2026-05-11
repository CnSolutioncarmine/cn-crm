
-- =========================================
-- QR CODES TABLE
-- =========================================
CREATE TABLE public.qr_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  type text NOT NULL CHECK (type IN ('link','text','file','vcard','wifi','email','phone','sms','geo')),
  is_dynamic boolean NOT NULL DEFAULT false,
  slug text UNIQUE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  style jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  scan_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_qr_codes_company ON public.qr_codes(company_id);
CREATE INDEX idx_qr_codes_slug ON public.qr_codes(slug) WHERE slug IS NOT NULL;
CREATE INDEX idx_qr_codes_type ON public.qr_codes(type);

ALTER TABLE public.qr_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view qr codes"
ON public.qr_codes FOR SELECT
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Company members can insert qr codes"
ON public.qr_codes FOR INSERT
WITH CHECK (public.user_belongs_to_company(company_id) AND auth.uid() = created_by);

CREATE POLICY "Company members can update qr codes"
ON public.qr_codes FOR UPDATE
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Company members can delete qr codes"
ON public.qr_codes FOR DELETE
USING (public.user_belongs_to_company(company_id));

-- =========================================
-- QR CODE SCANS TABLE
-- =========================================
CREATE TABLE public.qr_code_scans (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  qr_code_id uuid NOT NULL REFERENCES public.qr_codes(id) ON DELETE CASCADE,
  scanned_at timestamptz NOT NULL DEFAULT now(),
  ip_hash text,
  user_agent text,
  country text,
  city text,
  referer text
);

CREATE INDEX idx_qr_code_scans_qr ON public.qr_code_scans(qr_code_id);
CREATE INDEX idx_qr_code_scans_date ON public.qr_code_scans(scanned_at);

ALTER TABLE public.qr_code_scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view scans"
ON public.qr_code_scans FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.qr_codes q
    WHERE q.id = qr_code_scans.qr_code_id
      AND public.user_belongs_to_company(q.company_id)
  )
);

-- =========================================
-- SLUG GENERATOR
-- =========================================
CREATE OR REPLACE FUNCTION public.generate_qr_slug()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  chars text := 'abcdefghijkmnpqrstuvwxyz23456789';
  result text;
  exists_check boolean;
  attempts integer := 0;
BEGIN
  LOOP
    result := '';
    FOR i IN 1..8 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    END LOOP;
    SELECT EXISTS(SELECT 1 FROM public.qr_codes WHERE slug = result) INTO exists_check;
    IF NOT exists_check THEN
      RETURN result;
    END IF;
    attempts := attempts + 1;
    IF attempts > 10 THEN
      RAISE EXCEPTION 'Could not generate unique slug';
    END IF;
  END LOOP;
END;
$$;

-- Auto-assign slug on insert if dynamic
CREATE OR REPLACE FUNCTION public.qr_codes_set_slug()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_dynamic AND (NEW.slug IS NULL OR NEW.slug = '') THEN
    NEW.slug := public.generate_qr_slug();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_qr_codes_set_slug
BEFORE INSERT ON public.qr_codes
FOR EACH ROW EXECUTE FUNCTION public.qr_codes_set_slug();

-- updated_at trigger
CREATE TRIGGER trg_qr_codes_updated_at
BEFORE UPDATE ON public.qr_codes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================
-- PUBLIC SCAN RESOLVER (used by edge function)
-- =========================================
CREATE OR REPLACE FUNCTION public.resolve_qr_slug(_slug text)
RETURNS TABLE (
  id uuid,
  type text,
  payload jsonb,
  is_active boolean,
  expires_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT id, type, payload, is_active, expires_at
  FROM public.qr_codes
  WHERE slug = _slug;
$$;

CREATE OR REPLACE FUNCTION public.log_qr_scan(
  _qr_id uuid,
  _ip_hash text,
  _user_agent text,
  _country text,
  _city text,
  _referer text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.qr_code_scans (qr_code_id, ip_hash, user_agent, country, city, referer)
  VALUES (_qr_id, _ip_hash, _user_agent, _country, _city, _referer);
  UPDATE public.qr_codes SET scan_count = scan_count + 1 WHERE id = _qr_id;
END;
$$;

-- =========================================
-- STORAGE BUCKET
-- =========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('qr-code-files', 'qr-code-files', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "QR code files are publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'qr-code-files');

CREATE POLICY "Authenticated users can upload qr code files"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'qr-code-files' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update qr code files"
ON storage.objects FOR UPDATE
USING (bucket_id = 'qr-code-files' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete qr code files"
ON storage.objects FOR DELETE
USING (bucket_id = 'qr-code-files' AND auth.uid() IS NOT NULL);

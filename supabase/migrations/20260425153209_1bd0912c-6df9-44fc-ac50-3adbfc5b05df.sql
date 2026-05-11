-- Sequence per numerazione annuale preventivi
CREATE SEQUENCE IF NOT EXISTS public.dottore_preventivo_seq;

-- Stati preventivo
DO $$ BEGIN
  CREATE TYPE public.dottore_preventivo_status AS ENUM (
    'bozza', 'inviato', 'accettato', 'rifiutato', 'perso', 'in_pratica', 'archiviato'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Motivi perdita
DO $$ BEGIN
  CREATE TYPE public.dottore_perdita_reason AS ENUM (
    'prezzo', 'competitor', 'tempi', 'cliente_rinuncia', 'documenti_mancanti', 'altro'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Stati pratica (workflow installazione 15 step)
DO $$ BEGIN
  CREATE TYPE public.dottore_pratica_status AS ENUM (
    'in_attesa_documenti', 'documenti_ricevuti', 'invio_finanziaria',
    'in_valutazione_finanziaria', 'approvata_finanziaria', 'rifiutata_finanziaria',
    'ordine_macchina', 'macchina_in_arrivo', 'macchina_disponibile',
    'installazione_pianificata', 'installata', 'collaudo',
    'attiva', 'sospesa', 'chiusa'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- =====================================================
-- TABELLA PREVENTIVI
-- =====================================================
CREATE TABLE public.dottore_preventivi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL UNIQUE,
  anno INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM now()),

  vendor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  prospect_id UUID REFERENCES public.dottore_prospects(id) ON DELETE SET NULL,

  -- Snapshot input wizard
  input_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Raccomandazione
  recommended_model_code TEXT NOT NULL,
  configuration TEXT NOT NULL,
  copy_package_mono INTEGER NOT NULL DEFAULT 0,
  copy_package_color INTEGER NOT NULL DEFAULT 0,
  recommendation_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Scelta finale
  listino TEXT NOT NULL CHECK (listino IN ('DLL','GRENKE')),
  duration_months INTEGER NOT NULL CHECK (duration_months IN (36, 60)),
  rate_id UUID REFERENCES public.dottore_rental_rates(id),
  monthly_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  vendor_compensation NUMERIC(10,2) NOT NULL DEFAULT 0,

  -- Workflow
  status public.dottore_preventivo_status NOT NULL DEFAULT 'bozza',
  perdita_reason public.dottore_perdita_reason,
  perdita_note TEXT,

  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  lost_at TIMESTAMPTZ,
  pdf_url TEXT,
  notes TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_dottore_preventivi_vendor ON public.dottore_preventivi(vendor_id);
CREATE INDEX idx_dottore_preventivi_prospect ON public.dottore_preventivi(prospect_id);
CREATE INDEX idx_dottore_preventivi_status ON public.dottore_preventivi(status);
CREATE INDEX idx_dottore_preventivi_anno ON public.dottore_preventivi(anno);

-- =====================================================
-- TABELLA PRATICHE
-- =====================================================
CREATE TABLE public.dottore_pratiche (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL UNIQUE,
  preventivo_id UUID NOT NULL REFERENCES public.dottore_preventivi(id) ON DELETE RESTRICT,
  vendor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  prospect_id UUID REFERENCES public.dottore_prospects(id) ON DELETE SET NULL,

  status public.dottore_pratica_status NOT NULL DEFAULT 'in_attesa_documenti',
  status_history JSONB NOT NULL DEFAULT '[]'::jsonb,

  expected_delivery_date DATE,
  expected_install_date DATE,
  actual_install_date DATE,

  backoffice_notes TEXT,
  internal_notes TEXT,

  assigned_backoffice_id UUID REFERENCES auth.users(id),

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_dottore_pratiche_preventivo ON public.dottore_pratiche(preventivo_id);
CREATE INDEX idx_dottore_pratiche_vendor ON public.dottore_pratiche(vendor_id);
CREATE INDEX idx_dottore_pratiche_status ON public.dottore_pratiche(status);

-- =====================================================
-- TABELLA ALLEGATI
-- =====================================================
CREATE TABLE public.dottore_preventivo_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  preventivo_id UUID REFERENCES public.dottore_preventivi(id) ON DELETE CASCADE,
  pratica_id UUID REFERENCES public.dottore_pratiche(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES auth.users(id),

  doc_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT,
  size_bytes INTEGER,

  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,

  CHECK (preventivo_id IS NOT NULL OR pratica_id IS NOT NULL)
);

CREATE INDEX idx_dottore_attachments_preventivo ON public.dottore_preventivo_attachments(preventivo_id);
CREATE INDEX idx_dottore_attachments_pratica ON public.dottore_preventivo_attachments(pratica_id);
CREATE INDEX idx_dottore_attachments_vendor ON public.dottore_preventivo_attachments(vendor_id);

-- =====================================================
-- TRIGGER NUMERAZIONE AUTOMATICA
-- =====================================================
CREATE OR REPLACE FUNCTION public.dottore_assign_preventivo_number()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  IF NEW.numero IS NULL OR NEW.numero = '' THEN
    v_seq := nextval('public.dottore_preventivo_seq');
    NEW.numero := 'DOTT-' || NEW.anno || '-' || LPAD(v_seq::text, 5, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_dottore_preventivi_number
  BEFORE INSERT ON public.dottore_preventivi
  FOR EACH ROW EXECUTE FUNCTION public.dottore_assign_preventivo_number();

CREATE OR REPLACE FUNCTION public.dottore_assign_pratica_number()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_year INTEGER := EXTRACT(YEAR FROM now());
  v_count INTEGER;
BEGIN
  IF NEW.numero IS NULL OR NEW.numero = '' THEN
    SELECT COUNT(*) + 1 INTO v_count FROM public.dottore_pratiche
      WHERE EXTRACT(YEAR FROM created_at) = v_year;
    NEW.numero := 'PRAT-' || v_year || '-' || LPAD(v_count::text, 5, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_dottore_pratiche_number
  BEFORE INSERT ON public.dottore_pratiche
  FOR EACH ROW EXECUTE FUNCTION public.dottore_assign_pratica_number();

-- updated_at triggers
CREATE TRIGGER trg_dottore_preventivi_updated
  BEFORE UPDATE ON public.dottore_preventivi
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_dottore_pratiche_updated
  BEFORE UPDATE ON public.dottore_pratiche
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- RLS
-- =====================================================
ALTER TABLE public.dottore_preventivi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dottore_pratiche ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dottore_preventivo_attachments ENABLE ROW LEVEL SECURITY;

-- PREVENTIVI: vendor vede i propri, backoffice/admin vedono tutto
CREATE POLICY "vendor sees own preventivi"
  ON public.dottore_preventivi FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "vendor inserts own preventivi"
  ON public.dottore_preventivi FOR INSERT TO authenticated
  WITH CHECK (vendor_id = auth.uid());

CREATE POLICY "vendor updates own preventivi"
  ON public.dottore_preventivi FOR UPDATE TO authenticated
  USING (
    (vendor_id = auth.uid() AND status IN ('bozza','inviato'))
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
  );

CREATE POLICY "admin deletes preventivi"
  ON public.dottore_preventivi FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- PRATICHE
CREATE POLICY "vendor sees own pratiche"
  ON public.dottore_pratiche FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "backoffice inserts pratiche"
  ON public.dottore_pratiche FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
  );

CREATE POLICY "backoffice updates pratiche"
  ON public.dottore_pratiche FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
  );

-- ATTACHMENTS
CREATE POLICY "vendor sees own attachments"
  ON public.dottore_preventivo_attachments FOR SELECT TO authenticated
  USING (
    vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore')
    OR public.has_role(auth.uid(), 'responsabile_commerciale')
  );

CREATE POLICY "vendor inserts attachments"
  ON public.dottore_preventivo_attachments FOR INSERT TO authenticated
  WITH CHECK (vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore'));

CREATE POLICY "vendor deletes own attachments"
  ON public.dottore_preventivo_attachments FOR DELETE TO authenticated
  USING (vendor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'backoffice_dottore'));

-- =====================================================
-- STORAGE BUCKET per allegati
-- =====================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('dottore-attachments', 'dottore-attachments', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "vendor upload own dottore files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'dottore-attachments'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "vendor read own dottore files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'dottore-attachments'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'backoffice_dottore')
    )
  );

CREATE POLICY "vendor delete own dottore files"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'dottore-attachments'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.has_role(auth.uid(), 'admin')
    )
  );

-- Create commission status enum
CREATE TYPE public.commission_status AS ENUM ('bozza', 'compilata', 'firmata', 'annullata');

-- Create sales_commissions table
CREATE TABLE public.sales_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  created_by UUID NOT NULL,
  commission_number TEXT NOT NULL DEFAULT '',
  status commission_status NOT NULL DEFAULT 'bozza',
  agent_id UUID REFERENCES public.employees(id),
  client_id UUID REFERENCES public.clients(id),
  -- Client data
  ragione_sociale TEXT,
  sede_legale_via TEXT,
  sede_legale_nr TEXT,
  sede_legale_cap TEXT,
  sede_legale_citta TEXT,
  sede_legale_prov TEXT,
  telefono TEXT,
  cellulare TEXT,
  email TEXT,
  pec TEXT,
  codice_univoco TEXT,
  codice_fiscale TEXT,
  referente TEXT,
  sede_operativa_via TEXT,
  sede_operativa_nr TEXT,
  sede_operativa_cap TEXT,
  sede_operativa_citta TEXT,
  sede_operativa_prov TEXT,
  iban TEXT,
  presente_camerale BOOLEAN DEFAULT false,
  -- Copies
  copie_bw_incluse INTEGER DEFAULT 0,
  copie_colore_incluse INTEGER DEFAULT 0,
  eccedenza_bw NUMERIC(10,4) DEFAULT 0,
  eccedenza_colore NUMERIC(10,4) DEFAULT 0,
  eccedenza_scansioni NUMERIC(10,4) DEFAULT 0,
  soglia_bw INTEGER DEFAULT 0,
  soglia_colore INTEGER DEFAULT 0,
  omaggi TEXT,
  -- Notes
  note_installazione TEXT,
  -- GDPR
  gdpr_consenso BOOLEAN,
  gdpr_codice_fiscale TEXT,
  -- Signature
  signature_data TEXT,
  signer_name TEXT,
  signed_at TIMESTAMPTZ,
  device_info TEXT,
  ip_address TEXT,
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create sales_commission_lines table
CREATE TABLE public.sales_commission_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commission_id UUID NOT NULL REFERENCES public.sales_commissions(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  importo_rata NUMERIC(12,2) DEFAULT 0,
  quantita INTEGER DEFAULT 1,
  totale NUMERIC(12,2) DEFAULT 0,
  nr_rate INTEGER DEFAULT 1,
  frequenza_fatturazione TEXT DEFAULT 'M',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-generate commission_number trigger
CREATE OR REPLACE FUNCTION public.generate_commission_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(commission_number FROM 'COM-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.sales_commissions
  WHERE commission_number LIKE 'COM-' || year_part || '-%'
    AND company_id = NEW.company_id;
  
  NEW.commission_number := 'COM-' || year_part || '-' || LPAD(sequence_num::TEXT, 5, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_generate_commission_number
  BEFORE INSERT ON public.sales_commissions
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_commission_number();

-- Updated_at trigger
CREATE TRIGGER trg_sales_commissions_updated_at
  BEFORE UPDATE ON public.sales_commissions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_sales_ai_conversation_updated_at();

-- RLS
ALTER TABLE public.sales_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_commission_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view commissions of their company"
  ON public.sales_commissions FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert commissions for their company"
  ON public.sales_commissions FOR INSERT TO authenticated
  WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update commissions of their company"
  ON public.sales_commissions FOR UPDATE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete commissions of their company"
  ON public.sales_commissions FOR DELETE TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Lines RLS via parent
CREATE POLICY "Users can view commission lines"
  ON public.sales_commission_lines FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  ));

CREATE POLICY "Users can insert commission lines"
  ON public.sales_commission_lines FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  ));

CREATE POLICY "Users can update commission lines"
  ON public.sales_commission_lines FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  ));

CREATE POLICY "Users can delete commission lines"
  ON public.sales_commission_lines FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sales_commissions sc
    WHERE sc.id = commission_id
    AND public.user_belongs_to_company(auth.uid(), sc.company_id)
  ));

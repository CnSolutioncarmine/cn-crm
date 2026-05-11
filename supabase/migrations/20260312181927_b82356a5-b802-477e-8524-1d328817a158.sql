
-- ERP Documents table (testate documenti sincronizzati da Business Cube)
CREATE TABLE public.erp_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  
  -- Chiave univoca BC: tipork + anno + serie + numdoc
  erp_tipork VARCHAR(1) NOT NULL,
  erp_anno SMALLINT NOT NULL,
  erp_serie VARCHAR(3),
  erp_numdoc INTEGER NOT NULL,
  
  -- Tipo documento CRM derivato
  document_type VARCHAR(30) NOT NULL, -- fattura_attiva, fattura_passiva, ddt_vendita, ddt_carico, ddt_noleggio, ddt_visione, nota_credito, altro
  
  -- Dati testata
  document_date DATE,
  document_number VARCHAR(50), -- numero generato/formattato
  
  -- Riferimento cliente/fornitore
  erp_conto INTEGER, -- tm_conto (codice anagrafica BC)
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  
  -- Causale e stato
  erp_causale SMALLINT,
  causale_description VARCHAR(100),
  erp_flfatt VARCHAR(1), -- S=fatturato, N=non fatturato
  status VARCHAR(20) DEFAULT 'sincronizzato',
  
  -- Importi
  total_amount DECIMAL(14,2) DEFAULT 0,
  taxable_amount DECIMAL(14,2) DEFAULT 0,
  vat_amount DECIMAL(14,2) DEFAULT 0,
  total_goods DECIMAL(14,2) DEFAULT 0,
  
  -- Sconti documento
  discount1_percent DECIMAL(6,2) DEFAULT 0,
  discount2_percent DECIMAL(6,2) DEFAULT 0,
  discount_payment DECIMAL(6,2) DEFAULT 0,
  
  -- Pagamento
  payment_code SMALLINT,
  payment_date DATE,
  paid_amount DECIMAL(14,2) DEFAULT 0,
  
  -- Spedizione / DDT
  port VARCHAR(3),
  carrier_code SMALLINT,
  packages INTEGER,
  weight DECIMAL(10,3),
  appearance VARCHAR(30),
  transport_start_date TIMESTAMP WITH TIME ZONE,
  
  -- Destinazione
  destination_code INTEGER,
  destination_address TEXT,
  
  -- Agente
  agent_code SMALLINT,
  
  -- Riferimenti collegati
  erp_riferimento VARCHAR(50), -- tm_riferim
  erp_numfat INTEGER, -- tm_numfat (numero fattura collegata)
  erp_alffat VARCHAR(3),
  
  -- Note
  notes TEXT,
  internal_notes TEXT,
  
  -- Timestamp sincronizzazione
  erp_ultagg TIMESTAMP WITH TIME ZONE, -- tm_ultagg
  erp_last_sync_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Vincolo univocità per documento BC
  UNIQUE(company_id, erp_tipork, erp_anno, erp_serie, erp_numdoc)
);

-- Indici
CREATE INDEX idx_erp_documents_company ON public.erp_documents(company_id);
CREATE INDEX idx_erp_documents_type ON public.erp_documents(company_id, document_type);
CREATE INDEX idx_erp_documents_client ON public.erp_documents(client_id);
CREATE INDEX idx_erp_documents_supplier ON public.erp_documents(supplier_id);
CREATE INDEX idx_erp_documents_conto ON public.erp_documents(company_id, erp_conto);
CREATE INDEX idx_erp_documents_date ON public.erp_documents(company_id, document_date DESC);

-- ERP Document Lines (righe movmag sincronizzate)
CREATE TABLE public.erp_document_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.erp_documents(id) ON DELETE CASCADE NOT NULL,
  
  -- Chiave riga BC
  erp_riga INTEGER NOT NULL,
  
  -- Articolo
  product_code VARCHAR(50), -- mm_codart
  description VARCHAR(255), -- mm_descr
  unit_of_measure VARCHAR(3), -- mm_unmis
  
  -- Quantità e prezzi
  quantity DECIMAL(14,4) DEFAULT 0, -- mm_quant
  packages DECIMAL(14,4) DEFAULT 0, -- mm_colli
  unit_price DECIMAL(14,4) DEFAULT 0, -- mm_prezzo
  unit_price_vat_included DECIMAL(14,4) DEFAULT 0, -- mm_preziva
  
  -- Sconti (fino a 6)
  discount1 DECIMAL(6,2) DEFAULT 0, -- mm_scont1
  discount2 DECIMAL(6,2) DEFAULT 0, -- mm_scont2
  discount3 DECIMAL(6,2) DEFAULT 0, -- mm_scont3
  discount4 DECIMAL(6,2) DEFAULT 0, -- mm_scont4
  discount5 DECIMAL(6,2) DEFAULT 0, -- mm_scont5
  discount6 DECIMAL(6,2) DEFAULT 0, -- mm_scont6
  
  -- IVA
  vat_code SMALLINT, -- mm_codiva
  
  -- Importi calcolati
  line_total DECIMAL(14,2) DEFAULT 0, -- mm_valore
  
  -- Magazzino
  warehouse_code SMALLINT, -- mm_magaz
  lot_number INTEGER, -- mm_lotto
  serial_number VARCHAR(255), -- mm_matric
  location VARCHAR(18), -- mm_ubicaz
  
  -- Provvigioni
  commission1 DECIMAL(6,2) DEFAULT 0, -- mm_provv
  commission2 DECIMAL(6,2) DEFAULT 0, -- mm_provv2
  
  -- Riferimento ordine origine
  origin_type VARCHAR(1), -- mm_ortipo
  origin_year SMALLINT, -- mm_oranno
  origin_serie VARCHAR(3), -- mm_orserie
  origin_num INTEGER, -- mm_ornum
  origin_line INTEGER, -- mm_orriga
  
  -- Prodotto CRM collegato (se trovato)
  product_id UUID,
  
  -- Note
  notes TEXT, -- mm_note
  
  erp_ultagg TIMESTAMP WITH TIME ZONE, -- mm_ultagg
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  UNIQUE(document_id, erp_riga)
);

CREATE INDEX idx_erp_doc_lines_document ON public.erp_document_lines(document_id);
CREATE INDEX idx_erp_doc_lines_product ON public.erp_document_lines(product_code);

-- RLS Policies
ALTER TABLE public.erp_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_document_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view erp_documents of their company" ON public.erp_documents
  FOR SELECT TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can manage erp_documents of their company" ON public.erp_documents
  FOR ALL TO authenticated
  USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can view erp_document_lines via document" ON public.erp_document_lines
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.erp_documents d 
    WHERE d.id = document_id 
    AND public.user_belongs_to_company(auth.uid(), d.company_id)
  ));

CREATE POLICY "Users can manage erp_document_lines via document" ON public.erp_document_lines
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.erp_documents d 
    WHERE d.id = document_id 
    AND public.user_belongs_to_company(auth.uid(), d.company_id)
  ));

-- Service role policy for edge functions
CREATE POLICY "Service role full access erp_documents" ON public.erp_documents
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Service role full access erp_document_lines" ON public.erp_document_lines
  FOR ALL TO service_role USING (true) WITH CHECK (true);

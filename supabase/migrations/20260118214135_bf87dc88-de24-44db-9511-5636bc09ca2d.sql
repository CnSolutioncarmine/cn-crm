-- =============================================
-- MODULO VENDITE & CICLO ATTIVO (Business Cube Style)
-- =============================================

-- 1. AGENTI COMMERCIALI
CREATE TABLE IF NOT EXISTS public.sales_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  employee_id UUID REFERENCES public.employees(id),
  agent_code VARCHAR(20) NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  zone VARCHAR(100),
  commission_percent DECIMAL(5,2) DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. LISTINI PREZZI
CREATE TABLE IF NOT EXISTS public.price_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  code VARCHAR(20) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  currency VARCHAR(3) DEFAULT 'EUR',
  is_default BOOLEAN DEFAULT false,
  valid_from DATE,
  valid_to DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. PREZZI LISTINO (per articolo)
CREATE TABLE IF NOT EXISTS public.price_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  price_list_id UUID REFERENCES public.price_lists(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  unit_price DECIMAL(12,4) NOT NULL,
  min_quantity DECIMAL(12,4) DEFAULT 1,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  valid_from DATE,
  valid_to DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(price_list_id, product_id, min_quantity)
);

-- 4. CONDIZIONI COMMERCIALI CLIENTE
CREATE TABLE IF NOT EXISTS public.customer_commercial_conditions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  price_list_id UUID REFERENCES public.price_lists(id),
  agent_id UUID REFERENCES public.sales_agents(id),
  payment_terms VARCHAR(100), -- es: "30 gg DFFM", "60 gg", "RiBa"
  payment_method VARCHAR(50), -- bonifico, riba, contanti, carta
  discount1 DECIMAL(5,2) DEFAULT 0, -- sconto base
  discount2 DECIMAL(5,2) DEFAULT 0, -- sconto aggiuntivo
  discount3 DECIMAL(5,2) DEFAULT 0, -- sconto ulteriore
  credit_limit DECIMAL(12,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. SEDI/RECAPITI CLIENTE (già esiste client_locations, estendiamo)
ALTER TABLE public.client_locations 
  ADD COLUMN IF NOT EXISTS contact_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(50),
  ADD COLUMN IF NOT EXISTS is_billing_address BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_shipping_address BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS delivery_notes TEXT;

-- 6. DOCUMENTI VENDITA (preventivi, ordini, DDT, fatture)
CREATE TABLE IF NOT EXISTS public.sales_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id),
  client_id UUID REFERENCES public.clients(id),
  
  -- Tipo e numerazione
  document_type VARCHAR(20) NOT NULL, -- 'preventivo', 'ordine', 'ddt', 'fattura'
  document_number VARCHAR(50) NOT NULL,
  document_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  -- Collegamento documenti (catena preventivo->ordine->ddt->fattura)
  parent_document_id UUID REFERENCES public.sales_documents(id),
  origin_document_id UUID, -- documento origine della catena
  
  -- Indirizzi
  billing_address_id UUID REFERENCES public.client_locations(id),
  shipping_address_id UUID REFERENCES public.client_locations(id),
  
  -- Condizioni commerciali
  agent_id UUID REFERENCES public.sales_agents(id),
  price_list_id UUID REFERENCES public.price_lists(id),
  payment_terms VARCHAR(100),
  payment_method VARCHAR(50),
  
  -- Stato documento
  status VARCHAR(20) DEFAULT 'bozza', -- bozza, confermato, parziale, evaso, annullato
  
  -- Date specifiche per tipo
  valid_until DATE, -- per preventivi
  expected_delivery DATE, -- per ordini
  delivery_date DATE, -- per DDT
  due_date DATE, -- per fatture
  
  -- Totali
  subtotal DECIMAL(12,2) DEFAULT 0,
  discount_total DECIMAL(12,2) DEFAULT 0,
  taxable_amount DECIMAL(12,2) DEFAULT 0,
  vat_amount DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  
  -- Sconti documento
  discount1_percent DECIMAL(5,2) DEFAULT 0,
  discount2_percent DECIMAL(5,2) DEFAULT 0,
  discount3_percent DECIMAL(5,2) DEFAULT 0,
  
  -- Metadati
  notes TEXT,
  internal_notes TEXT,
  created_by UUID,
  updated_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. RIGHE DOCUMENTO VENDITA
CREATE TABLE IF NOT EXISTS public.sales_document_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.sales_documents(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL,
  
  -- Tipo riga
  line_type VARCHAR(20) DEFAULT 'product', -- product, service, description, discount, gift
  
  -- Articolo (opzionale per righe descrittive)
  product_id UUID REFERENCES public.products(id),
  product_code VARCHAR(50),
  description TEXT NOT NULL,
  
  -- Quantità
  quantity DECIMAL(12,4) DEFAULT 1,
  unit_of_measure VARCHAR(20) DEFAULT 'PZ',
  delivered_quantity DECIMAL(12,4) DEFAULT 0, -- per evasione parziale
  invoiced_quantity DECIMAL(12,4) DEFAULT 0,
  
  -- Prezzi
  unit_price DECIMAL(12,4) DEFAULT 0,
  
  -- Sconti multipli (cascata)
  discount1_percent DECIMAL(5,2) DEFAULT 0,
  discount2_percent DECIMAL(5,2) DEFAULT 0,
  discount3_percent DECIMAL(5,2) DEFAULT 0,
  discount4_percent DECIMAL(5,2) DEFAULT 0,
  
  -- IVA
  vat_rate DECIMAL(5,2) DEFAULT 22,
  vat_code VARCHAR(10), -- N1, N2, N3, ecc. per esenti
  
  -- Omaggio
  is_gift BOOLEAN DEFAULT false,
  gift_vat_included BOOLEAN DEFAULT false, -- IVA omaggio compresa o da addebitare
  
  -- Totali riga
  line_total DECIMAL(12,2) DEFAULT 0,
  vat_amount DECIMAL(12,2) DEFAULT 0,
  
  -- Collegamento a riga origine (per evasione)
  origin_line_id UUID REFERENCES public.sales_document_lines(id),
  
  -- Magazzino
  warehouse_id UUID,
  lot_number VARCHAR(100),
  serial_number VARCHAR(100),
  
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. SCADENZE DOCUMENTO (per fatture con pagamenti multipli)
CREATE TABLE IF NOT EXISTS public.sales_document_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.sales_documents(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(50),
  status VARCHAR(20) DEFAULT 'pending', -- pending, partial, paid
  paid_amount DECIMAL(12,2) DEFAULT 0,
  paid_date DATE,
  bank_reference VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. FUNZIONE CALCOLO PREZZO CON SCONTI A CASCATA
CREATE OR REPLACE FUNCTION calculate_cascading_discount(
  base_price DECIMAL,
  disc1 DECIMAL,
  disc2 DECIMAL,
  disc3 DECIMAL,
  disc4 DECIMAL DEFAULT 0
) RETURNS DECIMAL AS $$
BEGIN
  RETURN base_price 
    * (1 - COALESCE(disc1, 0) / 100)
    * (1 - COALESCE(disc2, 0) / 100)
    * (1 - COALESCE(disc3, 0) / 100)
    * (1 - COALESCE(disc4, 0) / 100);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 10. FUNZIONE PER GENERARE NUMERO DOCUMENTO
CREATE OR REPLACE FUNCTION generate_sales_document_number(
  p_company_id UUID,
  p_document_type VARCHAR
) RETURNS TEXT AS $$
DECLARE
  prefix TEXT;
  year_part TEXT;
  next_num INTEGER;
BEGIN
  CASE p_document_type
    WHEN 'preventivo' THEN prefix := 'PRV';
    WHEN 'ordine' THEN prefix := 'ORD';
    WHEN 'ddt' THEN prefix := 'DDT';
    WHEN 'fattura' THEN prefix := 'FAT';
    ELSE prefix := 'DOC';
  END CASE;
  
  year_part := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(document_number FROM prefix || year_part || '-([0-9]+)') AS INTEGER)
  ), 0) + 1
  INTO next_num
  FROM public.sales_documents
  WHERE company_id = p_company_id
    AND document_type = p_document_type
    AND document_number LIKE prefix || year_part || '-%';
  
  RETURN prefix || year_part || '-' || LPAD(next_num::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- 11. TRIGGER AUTO-GENERAZIONE NUMERO DOCUMENTO
CREATE OR REPLACE FUNCTION auto_generate_sales_document_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.document_number IS NULL OR NEW.document_number = '' THEN
    NEW.document_number := generate_sales_document_number(NEW.company_id, NEW.document_type);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_auto_sales_document_number ON public.sales_documents;
CREATE TRIGGER trg_auto_sales_document_number
  BEFORE INSERT ON public.sales_documents
  FOR EACH ROW
  EXECUTE FUNCTION auto_generate_sales_document_number();

-- 12. TRIGGER CALCOLO TOTALI RIGA
CREATE OR REPLACE FUNCTION calculate_sales_line_totals()
RETURNS TRIGGER AS $$
BEGIN
  -- Calcola prezzo netto con sconti a cascata
  NEW.line_total := calculate_cascading_discount(
    NEW.quantity * NEW.unit_price,
    NEW.discount1_percent,
    NEW.discount2_percent,
    NEW.discount3_percent,
    NEW.discount4_percent
  );
  
  -- Se omaggio, azzera totale (ma IVA potrebbe essere addebitata)
  IF NEW.is_gift AND NOT NEW.gift_vat_included THEN
    NEW.vat_amount := NEW.line_total * NEW.vat_rate / 100;
    NEW.line_total := 0;
  ELSE
    NEW.vat_amount := NEW.line_total * NEW.vat_rate / 100;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_calculate_sales_line_totals ON public.sales_document_lines;
CREATE TRIGGER trg_calculate_sales_line_totals
  BEFORE INSERT OR UPDATE ON public.sales_document_lines
  FOR EACH ROW
  EXECUTE FUNCTION calculate_sales_line_totals();

-- 13. TRIGGER AGGIORNAMENTO TOTALI DOCUMENTO
CREATE OR REPLACE FUNCTION update_sales_document_totals()
RETURNS TRIGGER AS $$
DECLARE
  v_doc_id UUID;
  v_subtotal DECIMAL;
  v_vat DECIMAL;
  v_discount1 DECIMAL;
  v_discount2 DECIMAL;
  v_discount3 DECIMAL;
BEGIN
  v_doc_id := COALESCE(NEW.document_id, OLD.document_id);
  
  -- Somma righe
  SELECT 
    COALESCE(SUM(line_total), 0),
    COALESCE(SUM(vat_amount), 0)
  INTO v_subtotal, v_vat
  FROM public.sales_document_lines
  WHERE document_id = v_doc_id;
  
  -- Applica sconti documento
  SELECT discount1_percent, discount2_percent, discount3_percent
  INTO v_discount1, v_discount2, v_discount3
  FROM public.sales_documents WHERE id = v_doc_id;
  
  UPDATE public.sales_documents
  SET 
    subtotal = v_subtotal,
    taxable_amount = calculate_cascading_discount(v_subtotal, v_discount1, v_discount2, v_discount3, 0),
    discount_total = v_subtotal - calculate_cascading_discount(v_subtotal, v_discount1, v_discount2, v_discount3, 0),
    vat_amount = v_vat,
    total_amount = calculate_cascading_discount(v_subtotal, v_discount1, v_discount2, v_discount3, 0) + v_vat,
    updated_at = now()
  WHERE id = v_doc_id;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_sales_document_totals ON public.sales_document_lines;
CREATE TRIGGER trg_update_sales_document_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.sales_document_lines
  FOR EACH ROW
  EXECUTE FUNCTION update_sales_document_totals();

-- INDICI
CREATE INDEX IF NOT EXISTS idx_sales_documents_company ON public.sales_documents(company_id);
CREATE INDEX IF NOT EXISTS idx_sales_documents_client ON public.sales_documents(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_documents_type_date ON public.sales_documents(document_type, document_date);
CREATE INDEX IF NOT EXISTS idx_sales_documents_status ON public.sales_documents(status);
CREATE INDEX IF NOT EXISTS idx_sales_document_lines_document ON public.sales_document_lines(document_id);
CREATE INDEX IF NOT EXISTS idx_sales_document_lines_product ON public.sales_document_lines(product_id);
CREATE INDEX IF NOT EXISTS idx_price_list_items_list ON public.price_list_items(price_list_id);
CREATE INDEX IF NOT EXISTS idx_price_list_items_product ON public.price_list_items(product_id);

-- RLS
ALTER TABLE public.sales_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_commercial_conditions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_document_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_document_payments ENABLE ROW LEVEL SECURITY;

-- Policy per sales_agents
CREATE POLICY "sales_agents_company_access" ON public.sales_agents
  FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policy per price_lists  
CREATE POLICY "price_lists_company_access" ON public.price_lists
  FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policy per price_list_items
CREATE POLICY "price_list_items_access" ON public.price_list_items
  FOR ALL USING (
    price_list_id IN (
      SELECT id FROM public.price_lists 
      WHERE company_id IN (SELECT get_user_companies(auth.uid()))
    )
  );

-- Policy per customer_commercial_conditions
CREATE POLICY "commercial_conditions_access" ON public.customer_commercial_conditions
  FOR ALL USING (
    client_id IN (
      SELECT id FROM public.clients 
      WHERE company_id IN (SELECT get_user_companies(auth.uid()))
    )
  );

-- Policy per sales_documents
CREATE POLICY "sales_documents_company_access" ON public.sales_documents
  FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policy per sales_document_lines
CREATE POLICY "sales_document_lines_access" ON public.sales_document_lines
  FOR ALL USING (
    document_id IN (
      SELECT id FROM public.sales_documents 
      WHERE company_id IN (SELECT get_user_companies(auth.uid()))
    )
  );

-- Policy per sales_document_payments
CREATE POLICY "sales_document_payments_access" ON public.sales_document_payments
  FOR ALL USING (
    document_id IN (
      SELECT id FROM public.sales_documents 
      WHERE company_id IN (SELECT get_user_companies(auth.uid()))
    )
  );
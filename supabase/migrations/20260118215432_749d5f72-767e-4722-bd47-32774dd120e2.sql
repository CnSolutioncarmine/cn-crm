-- =============================================
-- MODULO ACQUISTI & CICLO PASSIVO
-- =============================================

-- Tabella fornitori (estensione se non esiste già completa)
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS payment_terms TEXT;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS default_price_list_id UUID;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS lead_time_days INTEGER DEFAULT 0;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS minimum_order_amount DECIMAL(12,2) DEFAULT 0;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS discount1_percent DECIMAL(5,2) DEFAULT 0;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS discount2_percent DECIMAL(5,2) DEFAULT 0;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS bank_iban TEXT;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS bank_swift TEXT;

-- Documenti di acquisto (ordini, DDT carico, fatture fornitore)
CREATE TABLE IF NOT EXISTS public.purchase_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  document_type TEXT NOT NULL CHECK (document_type IN ('ordine', 'ddt_carico', 'fattura')),
  document_number TEXT,
  document_date DATE NOT NULL DEFAULT CURRENT_DATE,
  supplier_document_number TEXT, -- Numero documento del fornitore
  supplier_document_date DATE,
  parent_document_id UUID REFERENCES purchase_documents(id),
  origin_document_id UUID REFERENCES purchase_documents(id),
  
  -- Indirizzi
  delivery_address TEXT,
  
  -- Condizioni
  payment_terms TEXT,
  payment_method TEXT,
  
  -- Stato
  status TEXT NOT NULL DEFAULT 'bozza' CHECK (status IN ('bozza', 'confermato', 'parziale', 'evaso', 'annullato')),
  
  -- Date
  expected_delivery DATE,
  actual_delivery DATE,
  due_date DATE,
  
  -- Totali
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  taxable_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  vat_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  
  -- Sconti a cascata
  discount1_percent DECIMAL(5,2) DEFAULT 0,
  discount2_percent DECIMAL(5,2) DEFAULT 0,
  discount3_percent DECIMAL(5,2) DEFAULT 0,
  
  -- Note
  notes TEXT,
  internal_notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID
);

-- Righe documenti acquisto
CREATE TABLE IF NOT EXISTS public.purchase_document_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES purchase_documents(id) ON DELETE CASCADE,
  line_number INTEGER NOT NULL,
  
  -- Tipo riga
  line_type TEXT NOT NULL DEFAULT 'product' CHECK (line_type IN ('product', 'service', 'description', 'discount')),
  
  -- Prodotto
  product_id UUID,
  product_code TEXT,
  description TEXT NOT NULL,
  
  -- Quantità
  quantity DECIMAL(12,4) NOT NULL DEFAULT 1,
  unit_of_measure TEXT DEFAULT 'PZ',
  received_quantity DECIMAL(12,4) DEFAULT 0,
  invoiced_quantity DECIMAL(12,4) DEFAULT 0,
  
  -- Prezzi
  unit_price DECIMAL(12,4) NOT NULL DEFAULT 0,
  list_price DECIMAL(12,4), -- Prezzo da listino per confronto
  price_variance DECIMAL(12,4), -- Differenza prezzo
  
  -- Sconti
  discount1_percent DECIMAL(5,2) DEFAULT 0,
  discount2_percent DECIMAL(5,2) DEFAULT 0,
  discount3_percent DECIMAL(5,2) DEFAULT 0,
  discount4_percent DECIMAL(5,2) DEFAULT 0,
  
  -- IVA
  vat_rate DECIMAL(5,2) DEFAULT 22,
  vat_code TEXT,
  
  -- Totali riga
  line_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  vat_amount DECIMAL(12,2) DEFAULT 0,
  
  -- Tracciabilità
  origin_line_id UUID,
  warehouse_id UUID,
  lot_number TEXT,
  serial_number TEXT,
  expiry_date DATE,
  
  -- Note
  notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Listini fornitore
CREATE TABLE IF NOT EXISTS public.supplier_price_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  name TEXT NOT NULL,
  currency TEXT DEFAULT 'EUR',
  valid_from DATE,
  valid_to DATE,
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Articoli listino fornitore
CREATE TABLE IF NOT EXISTS public.supplier_price_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  price_list_id UUID NOT NULL REFERENCES supplier_price_lists(id) ON DELETE CASCADE,
  product_id UUID,
  product_code TEXT NOT NULL,
  description TEXT,
  unit_price DECIMAL(12,4) NOT NULL,
  min_quantity DECIMAL(12,4) DEFAULT 1,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  lead_time_days INTEGER DEFAULT 0,
  supplier_product_code TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Storico prezzi acquisto per articolo/fornitore
CREATE TABLE IF NOT EXISTS public.purchase_price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  supplier_id UUID NOT NULL REFERENCES suppliers(id),
  product_id UUID,
  product_code TEXT NOT NULL,
  purchase_date DATE NOT NULL,
  document_id UUID REFERENCES purchase_documents(id),
  quantity DECIMAL(12,4) NOT NULL,
  unit_price DECIMAL(12,4) NOT NULL,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  final_price DECIMAL(12,4) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Trigger per numerazione automatica documenti acquisto
CREATE OR REPLACE FUNCTION generate_purchase_document_number()
RETURNS TRIGGER AS $$
DECLARE
  prefix TEXT;
  year_suffix TEXT;
  next_num INTEGER;
  new_number TEXT;
BEGIN
  IF NEW.document_number IS NOT NULL THEN
    RETURN NEW;
  END IF;

  year_suffix := to_char(NEW.document_date, 'YY');
  
  CASE NEW.document_type
    WHEN 'ordine' THEN prefix := 'OA';
    WHEN 'ddt_carico' THEN prefix := 'DC';
    WHEN 'fattura' THEN prefix := 'FA';
    ELSE prefix := 'PA';
  END CASE;

  SELECT COALESCE(MAX(
    CASE 
      WHEN document_number ~ ('^' || prefix || year_suffix || '-[0-9]+$')
      THEN CAST(SUBSTRING(document_number FROM '[0-9]+$') AS INTEGER)
      ELSE 0 
    END
  ), 0) + 1
  INTO next_num
  FROM public.purchase_documents
  WHERE company_id = NEW.company_id
    AND document_type = NEW.document_type
    AND EXTRACT(YEAR FROM document_date) = EXTRACT(YEAR FROM NEW.document_date);

  new_number := prefix || year_suffix || '-' || LPAD(next_num::TEXT, 5, '0');
  NEW.document_number := new_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_auto_purchase_document_number ON public.purchase_documents;
CREATE TRIGGER trg_auto_purchase_document_number
  BEFORE INSERT ON public.purchase_documents
  FOR EACH ROW
  EXECUTE FUNCTION generate_purchase_document_number();

-- Trigger per calcolo totali riga acquisto
CREATE OR REPLACE FUNCTION calculate_purchase_line_totals()
RETURNS TRIGGER AS $$
DECLARE
  net_price DECIMAL(12,4);
BEGIN
  net_price := NEW.unit_price;
  
  IF NEW.discount1_percent > 0 THEN
    net_price := net_price * (1 - NEW.discount1_percent / 100);
  END IF;
  IF NEW.discount2_percent > 0 THEN
    net_price := net_price * (1 - NEW.discount2_percent / 100);
  END IF;
  IF NEW.discount3_percent > 0 THEN
    net_price := net_price * (1 - NEW.discount3_percent / 100);
  END IF;
  IF NEW.discount4_percent > 0 THEN
    net_price := net_price * (1 - NEW.discount4_percent / 100);
  END IF;

  NEW.line_total := ROUND(net_price * NEW.quantity, 2);
  NEW.vat_amount := ROUND(NEW.line_total * COALESCE(NEW.vat_rate, 22) / 100, 2);

  -- Calcola varianza prezzo se abbiamo un prezzo listino
  IF NEW.list_price IS NOT NULL AND NEW.list_price > 0 THEN
    NEW.price_variance := NEW.unit_price - NEW.list_price;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_calculate_purchase_line_totals ON public.purchase_document_lines;
CREATE TRIGGER trg_calculate_purchase_line_totals
  BEFORE INSERT OR UPDATE ON public.purchase_document_lines
  FOR EACH ROW
  EXECUTE FUNCTION calculate_purchase_line_totals();

-- Trigger per aggiornare totali documento acquisto
CREATE OR REPLACE FUNCTION update_purchase_document_totals()
RETURNS TRIGGER AS $$
DECLARE
  doc_id UUID;
  calc_subtotal DECIMAL(12,2);
  calc_vat DECIMAL(12,2);
  doc_discount1 DECIMAL(5,2);
  doc_discount2 DECIMAL(5,2);
  doc_discount3 DECIMAL(5,2);
  discount_amount DECIMAL(12,2);
  taxable DECIMAL(12,2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    doc_id := OLD.document_id;
  ELSE
    doc_id := NEW.document_id;
  END IF;

  SELECT COALESCE(SUM(line_total), 0), COALESCE(SUM(vat_amount), 0)
  INTO calc_subtotal, calc_vat
  FROM public.purchase_document_lines
  WHERE document_id = doc_id;

  SELECT COALESCE(discount1_percent, 0), COALESCE(discount2_percent, 0), COALESCE(discount3_percent, 0)
  INTO doc_discount1, doc_discount2, doc_discount3
  FROM public.purchase_documents
  WHERE id = doc_id;

  taxable := calc_subtotal;
  discount_amount := 0;

  IF doc_discount1 > 0 THEN
    discount_amount := discount_amount + (taxable * doc_discount1 / 100);
    taxable := taxable * (1 - doc_discount1 / 100);
  END IF;
  IF doc_discount2 > 0 THEN
    discount_amount := discount_amount + (taxable * doc_discount2 / 100);
    taxable := taxable * (1 - doc_discount2 / 100);
  END IF;
  IF doc_discount3 > 0 THEN
    discount_amount := discount_amount + (taxable * doc_discount3 / 100);
    taxable := taxable * (1 - doc_discount3 / 100);
  END IF;

  UPDATE public.purchase_documents
  SET 
    subtotal = calc_subtotal,
    discount_total = ROUND(discount_amount, 2),
    taxable_amount = ROUND(taxable, 2),
    vat_amount = ROUND(taxable * 0.22, 2),
    total_amount = ROUND(taxable * 1.22, 2),
    updated_at = now()
  WHERE id = doc_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_update_purchase_document_totals ON public.purchase_document_lines;
CREATE TRIGGER trg_update_purchase_document_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.purchase_document_lines
  FOR EACH ROW
  EXECUTE FUNCTION update_purchase_document_totals();

-- Trigger per registrare storico prezzi
CREATE OR REPLACE FUNCTION record_purchase_price_history()
RETURNS TRIGGER AS $$
DECLARE
  doc_record RECORD;
BEGIN
  -- Solo per fatture confermate
  SELECT pd.* INTO doc_record
  FROM public.purchase_documents pd
  WHERE pd.id = NEW.document_id;
  
  IF doc_record.document_type = 'fattura' AND doc_record.status = 'confermato' THEN
    INSERT INTO public.purchase_price_history (
      company_id, supplier_id, product_id, product_code, purchase_date,
      document_id, quantity, unit_price, discount_percent, final_price
    ) VALUES (
      doc_record.company_id,
      doc_record.supplier_id,
      NEW.product_id,
      NEW.product_code,
      doc_record.document_date,
      doc_record.id,
      NEW.quantity,
      NEW.unit_price,
      COALESCE(NEW.discount1_percent, 0),
      NEW.line_total / NULLIF(NEW.quantity, 0)
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Enable RLS
ALTER TABLE public.purchase_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_document_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_price_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_price_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view purchase documents of their company" ON public.purchase_documents
  FOR SELECT USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert purchase documents for their company" ON public.purchase_documents
  FOR INSERT WITH CHECK (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update purchase documents of their company" ON public.purchase_documents
  FOR UPDATE USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete purchase documents of their company" ON public.purchase_documents
  FOR DELETE USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage purchase document lines" ON public.purchase_document_lines
  FOR ALL USING (
    document_id IN (
      SELECT id FROM purchase_documents WHERE company_id IN (
        SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can view supplier price lists" ON public.supplier_price_lists
  FOR SELECT USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage supplier price lists" ON public.supplier_price_lists
  FOR ALL USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage supplier price list items" ON public.supplier_price_list_items
  FOR ALL USING (
    price_list_id IN (
      SELECT id FROM supplier_price_lists WHERE company_id IN (
        SELECT company_id FROM company_memberships WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can view purchase price history" ON public.purchase_price_history
  FOR SELECT USING (company_id IN (SELECT company_id FROM company_memberships WHERE user_id = auth.uid()));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_purchase_documents_company ON public.purchase_documents(company_id);
CREATE INDEX IF NOT EXISTS idx_purchase_documents_supplier ON public.purchase_documents(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_documents_type ON public.purchase_documents(document_type);
CREATE INDEX IF NOT EXISTS idx_purchase_documents_status ON public.purchase_documents(status);
CREATE INDEX IF NOT EXISTS idx_purchase_documents_date ON public.purchase_documents(document_date);
CREATE INDEX IF NOT EXISTS idx_purchase_document_lines_document ON public.purchase_document_lines(document_id);
CREATE INDEX IF NOT EXISTS idx_purchase_price_history_supplier ON public.purchase_price_history(supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_price_history_product ON public.purchase_price_history(product_code);
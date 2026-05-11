
-- =============================================
-- FASE 1: MAGAZZINO, FORNITORI, PARTITARIO
-- =============================================

-- =============================================
-- 1. GESTIONE MAGAZZINO
-- =============================================

-- Magazzini/Ubicazioni
CREATE TABLE public.warehouses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  address TEXT,
  city TEXT,
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for warehouses
CREATE POLICY "Users can view warehouses of their company" 
ON public.warehouses FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert warehouses for their company" 
ON public.warehouses FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update warehouses of their company" 
ON public.warehouses FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete warehouses of their company" 
ON public.warehouses FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Inventario per ubicazione
CREATE TABLE public.warehouse_inventory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE CASCADE,
  consumable_id UUID REFERENCES public.consumables(id) ON DELETE CASCADE,
  quantity INTEGER DEFAULT 0,
  reserved_quantity INTEGER DEFAULT 0,
  location_code TEXT,
  min_quantity INTEGER DEFAULT 0,
  max_quantity INTEGER,
  last_count_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(warehouse_id, consumable_id)
);

ALTER TABLE public.warehouse_inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view inventory of their company" 
ON public.warehouse_inventory FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage inventory of their company" 
ON public.warehouse_inventory FOR ALL 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Movimenti di magazzino estesi
CREATE TABLE public.warehouse_movements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE CASCADE,
  to_warehouse_id UUID REFERENCES public.warehouses(id),
  consumable_id UUID REFERENCES public.consumables(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('in', 'out', 'transfer', 'adjustment', 'return', 'consumption')),
  quantity INTEGER NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  unit_cost DECIMAL(12,2),
  total_cost DECIMAL(12,2),
  notes TEXT,
  movement_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.warehouse_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view movements of their company" 
ON public.warehouse_movements FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert movements for their company" 
ON public.warehouse_movements FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- =============================================
-- 2. GESTIONE FORNITORI E ACQUISTI
-- =============================================

-- Anagrafica fornitori
CREATE TABLE public.suppliers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  code TEXT,
  name TEXT NOT NULL,
  vat_number TEXT,
  fiscal_code TEXT,
  address TEXT,
  city TEXT,
  province TEXT,
  postal_code TEXT,
  country TEXT DEFAULT 'IT',
  phone TEXT,
  email TEXT,
  pec TEXT,
  website TEXT,
  payment_terms INTEGER DEFAULT 30,
  payment_method TEXT,
  bank_name TEXT,
  iban TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view suppliers of their company" 
ON public.suppliers FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert suppliers for their company" 
ON public.suppliers FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update suppliers of their company" 
ON public.suppliers FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete suppliers of their company" 
ON public.suppliers FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Contatti fornitore
CREATE TABLE public.supplier_contacts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  role TEXT,
  department TEXT,
  phone TEXT,
  mobile TEXT,
  email TEXT,
  is_primary BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage supplier contacts" 
ON public.supplier_contacts FOR ALL 
USING (supplier_id IN (SELECT id FROM public.suppliers WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())));

-- Ordini di acquisto
CREATE TABLE public.purchase_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE CASCADE,
  order_number TEXT,
  order_date DATE DEFAULT CURRENT_DATE,
  expected_delivery_date DATE,
  actual_delivery_date DATE,
  status TEXT DEFAULT 'bozza' CHECK (status IN ('bozza', 'inviato', 'confermato', 'parziale', 'ricevuto', 'annullato')),
  warehouse_id UUID REFERENCES public.warehouses(id),
  subtotal DECIMAL(12,2) DEFAULT 0,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  vat_amount DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  shipping_cost DECIMAL(12,2) DEFAULT 0,
  payment_terms INTEGER,
  notes TEXT,
  internal_notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view purchase orders of their company" 
ON public.purchase_orders FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert purchase orders for their company" 
ON public.purchase_orders FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update purchase orders of their company" 
ON public.purchase_orders FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete purchase orders of their company" 
ON public.purchase_orders FOR DELETE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Righe ordine acquisto
CREATE TABLE public.purchase_order_lines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  purchase_order_id UUID REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  consumable_id UUID REFERENCES public.consumables(id),
  line_number INTEGER,
  description TEXT NOT NULL,
  sku TEXT,
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  vat_rate DECIMAL(5,2) DEFAULT 22,
  line_total DECIMAL(12,2),
  received_quantity INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.purchase_order_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage purchase order lines" 
ON public.purchase_order_lines FOR ALL 
USING (purchase_order_id IN (SELECT id FROM public.purchase_orders WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())));

-- Storico prezzi fornitore
CREATE TABLE public.supplier_price_list (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE CASCADE,
  consumable_id UUID REFERENCES public.consumables(id) ON DELETE CASCADE,
  supplier_sku TEXT,
  unit_price DECIMAL(12,2) NOT NULL,
  min_quantity INTEGER DEFAULT 1,
  lead_time_days INTEGER,
  valid_from DATE DEFAULT CURRENT_DATE,
  valid_to DATE,
  is_preferred BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_price_list ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage supplier price list" 
ON public.supplier_price_list FOR ALL 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- =============================================
-- 3. PARTITARIO CLIENTI (SCADENZIARIO)
-- =============================================

-- Scadenzario/partitario clienti
CREATE TABLE public.customer_ledger (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id),
  document_type TEXT NOT NULL CHECK (document_type IN ('fattura', 'nota_credito', 'anticipo', 'altro')),
  document_number TEXT,
  document_date DATE NOT NULL,
  due_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  paid_amount DECIMAL(12,2) DEFAULT 0,
  balance DECIMAL(12,2) GENERATED ALWAYS AS (amount - paid_amount) STORED,
  status TEXT DEFAULT 'aperto' CHECK (status IN ('aperto', 'parziale', 'chiuso', 'contestato', 'inesigibile')),
  payment_method TEXT,
  notes TEXT,
  last_reminder_date DATE,
  reminder_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view customer ledger of their company" 
ON public.customer_ledger FOR SELECT 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert customer ledger entries" 
ON public.customer_ledger FOR INSERT 
WITH CHECK (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

CREATE POLICY "Users can update customer ledger" 
ON public.customer_ledger FOR UPDATE 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Incassi/pagamenti ricevuti
CREATE TABLE public.payments_received (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount DECIMAL(12,2) NOT NULL,
  payment_method TEXT,
  bank_account TEXT,
  reference TEXT,
  notes TEXT,
  is_advance BOOLEAN DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payments_received ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage payments of their company" 
ON public.payments_received FOR ALL 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- Allocazione pagamenti a fatture
CREATE TABLE public.payment_allocations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_id UUID REFERENCES public.payments_received(id) ON DELETE CASCADE,
  ledger_entry_id UUID REFERENCES public.customer_ledger(id) ON DELETE CASCADE,
  amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage payment allocations" 
ON public.payment_allocations FOR ALL 
USING (payment_id IN (SELECT id FROM public.payments_received WHERE company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid())));

-- Storico solleciti
CREATE TABLE public.payment_reminders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  ledger_entry_id UUID REFERENCES public.customer_ledger(id),
  reminder_type TEXT CHECK (reminder_type IN ('email', 'letter', 'phone', 'legal')),
  reminder_level INTEGER DEFAULT 1,
  sent_date DATE,
  due_amount DECIMAL(12,2),
  notes TEXT,
  response TEXT,
  response_date DATE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage payment reminders" 
ON public.payment_reminders FOR ALL 
USING (company_id IN (SELECT company_id FROM public.company_memberships WHERE user_id = auth.uid()));

-- =============================================
-- TRIGGERS E FUNZIONI
-- =============================================

-- Trigger per updated_at
CREATE TRIGGER update_warehouses_updated_at
  BEFORE UPDATE ON public.warehouses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_warehouse_inventory_updated_at
  BEFORE UPDATE ON public.warehouse_inventory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_supplier_contacts_updated_at
  BEFORE UPDATE ON public.supplier_contacts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_purchase_orders_updated_at
  BEFORE UPDATE ON public.purchase_orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_supplier_price_list_updated_at
  BEFORE UPDATE ON public.supplier_price_list
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_ledger_updated_at
  BEFORE UPDATE ON public.customer_ledger
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payments_received_updated_at
  BEFORE UPDATE ON public.payments_received
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per aggiornare inventario dopo movimento
CREATE OR REPLACE FUNCTION public.update_inventory_on_movement()
RETURNS TRIGGER AS $$
BEGIN
  -- Per movimenti IN
  IF NEW.movement_type = 'in' THEN
    INSERT INTO public.warehouse_inventory (company_id, warehouse_id, consumable_id, quantity)
    VALUES (NEW.company_id, NEW.warehouse_id, NEW.consumable_id, NEW.quantity)
    ON CONFLICT (warehouse_id, consumable_id) 
    DO UPDATE SET quantity = warehouse_inventory.quantity + NEW.quantity, updated_at = now();
  
  -- Per movimenti OUT
  ELSIF NEW.movement_type IN ('out', 'consumption') THEN
    UPDATE public.warehouse_inventory 
    SET quantity = quantity - NEW.quantity, updated_at = now()
    WHERE warehouse_id = NEW.warehouse_id AND consumable_id = NEW.consumable_id;
  
  -- Per trasferimenti
  ELSIF NEW.movement_type = 'transfer' AND NEW.to_warehouse_id IS NOT NULL THEN
    -- Rimuovi dal magazzino origine
    UPDATE public.warehouse_inventory 
    SET quantity = quantity - NEW.quantity, updated_at = now()
    WHERE warehouse_id = NEW.warehouse_id AND consumable_id = NEW.consumable_id;
    
    -- Aggiungi al magazzino destinazione
    INSERT INTO public.warehouse_inventory (company_id, warehouse_id, consumable_id, quantity)
    VALUES (NEW.company_id, NEW.to_warehouse_id, NEW.consumable_id, NEW.quantity)
    ON CONFLICT (warehouse_id, consumable_id) 
    DO UPDATE SET quantity = warehouse_inventory.quantity + NEW.quantity, updated_at = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_inventory_on_movement
  AFTER INSERT ON public.warehouse_movements
  FOR EACH ROW EXECUTE FUNCTION public.update_inventory_on_movement();

-- Funzione per aggiornare stato ledger dopo allocazione pagamento
CREATE OR REPLACE FUNCTION public.update_ledger_on_allocation()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.customer_ledger 
  SET 
    paid_amount = (SELECT COALESCE(SUM(amount), 0) FROM public.payment_allocations WHERE ledger_entry_id = NEW.ledger_entry_id),
    status = CASE 
      WHEN (SELECT COALESCE(SUM(amount), 0) FROM public.payment_allocations WHERE ledger_entry_id = NEW.ledger_entry_id) >= amount THEN 'chiuso'
      WHEN (SELECT COALESCE(SUM(amount), 0) FROM public.payment_allocations WHERE ledger_entry_id = NEW.ledger_entry_id) > 0 THEN 'parziale'
      ELSE 'aperto'
    END,
    updated_at = now()
  WHERE id = NEW.ledger_entry_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_ledger_on_allocation
  AFTER INSERT OR UPDATE OR DELETE ON public.payment_allocations
  FOR EACH ROW EXECUTE FUNCTION public.update_ledger_on_allocation();

-- Generatore numeri ordine acquisto
CREATE OR REPLACE FUNCTION public.generate_purchase_order_number(p_company_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_year TEXT;
  v_count INTEGER;
  v_number TEXT;
BEGIN
  v_year := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  SELECT COUNT(*) + 1 INTO v_count
  FROM public.purchase_orders
  WHERE company_id = p_company_id
    AND EXTRACT(YEAR FROM order_date) = EXTRACT(YEAR FROM CURRENT_DATE);
  
  v_number := 'OA-' || v_year || '-' || LPAD(v_count::TEXT, 5, '0');
  
  RETURN v_number;
END;
$$ LANGUAGE plpgsql;

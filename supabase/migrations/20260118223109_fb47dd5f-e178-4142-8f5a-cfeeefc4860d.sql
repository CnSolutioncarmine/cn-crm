-- ====================================
-- MAGAZZINO EVOLUTO - Zone e Ubicazioni
-- ====================================

-- Zone all'interno dei magazzini
CREATE TABLE public.warehouse_zones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  zone_type TEXT DEFAULT 'storage', -- storage, picking, receiving, shipping, quarantine
  temperature_controlled BOOLEAN DEFAULT false,
  min_temperature DECIMAL(5,2),
  max_temperature DECIMAL(5,2),
  capacity INTEGER,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(warehouse_id, code)
);

-- Ubicazioni specifiche nelle zone (scaffali, ripiani)
CREATE TABLE public.warehouse_locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  zone_id UUID NOT NULL REFERENCES public.warehouse_zones(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  description TEXT,
  aisle TEXT,
  rack TEXT,
  shelf TEXT,
  bin TEXT,
  barcode TEXT,
  capacity INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(zone_id, code)
);

-- ====================================
-- Lotti e Tracciabilità
-- ====================================

-- Lotti dei materiali
CREATE TABLE public.inventory_lots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE CASCADE,
  lot_number TEXT NOT NULL,
  batch_number TEXT,
  serial_number TEXT,
  manufacturing_date DATE,
  expiry_date DATE,
  supplier_id UUID REFERENCES public.suppliers(id),
  purchase_document_id UUID REFERENCES public.purchase_documents(id),
  purchase_price DECIMAL(12,4),
  quantity_received INTEGER DEFAULT 0,
  quantity_remaining INTEGER DEFAULT 0,
  status TEXT DEFAULT 'available', -- available, reserved, quarantine, expired, depleted
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, consumable_id, lot_number)
);

-- Inventario per ubicazione e lotto (granularità massima)
CREATE TABLE public.inventory_by_location (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE CASCADE,
  zone_id UUID REFERENCES public.warehouse_zones(id),
  location_id UUID REFERENCES public.warehouse_locations(id),
  consumable_id UUID NOT NULL REFERENCES public.consumables(id),
  lot_id UUID REFERENCES public.inventory_lots(id),
  quantity INTEGER NOT NULL DEFAULT 0,
  reserved_quantity INTEGER DEFAULT 0,
  last_count_quantity INTEGER,
  last_count_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ====================================
-- Prenotazioni Stock
-- ====================================

CREATE TABLE public.stock_reservations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  inventory_location_id UUID REFERENCES public.inventory_by_location(id),
  consumable_id UUID NOT NULL REFERENCES public.consumables(id),
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id),
  lot_id UUID REFERENCES public.inventory_lots(id),
  quantity INTEGER NOT NULL,
  reference_type TEXT NOT NULL, -- ticket, order, transfer, production
  reference_id UUID NOT NULL,
  reserved_by UUID REFERENCES auth.users(id),
  reserved_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  status TEXT DEFAULT 'active', -- active, fulfilled, cancelled, expired
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  fulfilled_at TIMESTAMPTZ
);

-- ====================================
-- Inventari Fisici
-- ====================================

-- Sessioni di inventario
CREATE TABLE public.inventory_counts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id),
  zone_id UUID REFERENCES public.warehouse_zones(id),
  count_type TEXT DEFAULT 'full', -- full, cycle, spot
  status TEXT DEFAULT 'draft', -- draft, in_progress, completed, cancelled
  scheduled_date DATE,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  started_by UUID REFERENCES auth.users(id),
  completed_by UUID REFERENCES auth.users(id),
  notes TEXT,
  total_items INTEGER DEFAULT 0,
  counted_items INTEGER DEFAULT 0,
  variance_items INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Righe dell'inventario
CREATE TABLE public.inventory_count_lines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  count_id UUID NOT NULL REFERENCES public.inventory_counts(id) ON DELETE CASCADE,
  consumable_id UUID NOT NULL REFERENCES public.consumables(id),
  location_id UUID REFERENCES public.warehouse_locations(id),
  lot_id UUID REFERENCES public.inventory_lots(id),
  expected_quantity INTEGER DEFAULT 0,
  counted_quantity INTEGER,
  variance INTEGER GENERATED ALWAYS AS (COALESCE(counted_quantity, 0) - expected_quantity) STORED,
  unit_cost DECIMAL(12,4),
  variance_value DECIMAL(12,2) GENERATED ALWAYS AS ((COALESCE(counted_quantity, 0) - expected_quantity) * COALESCE(unit_cost, 0)) STORED,
  counted_by UUID REFERENCES auth.users(id),
  counted_at TIMESTAMPTZ,
  notes TEXT,
  status TEXT DEFAULT 'pending', -- pending, counted, verified
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ====================================
-- Suggerimenti Riordino
-- ====================================

CREATE TABLE public.reorder_suggestions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  consumable_id UUID NOT NULL REFERENCES public.consumables(id),
  warehouse_id UUID REFERENCES public.warehouses(id),
  current_quantity INTEGER NOT NULL,
  min_quantity INTEGER NOT NULL,
  max_quantity INTEGER,
  suggested_quantity INTEGER NOT NULL,
  avg_daily_usage DECIMAL(10,4),
  days_of_stock DECIMAL(10,2),
  priority TEXT DEFAULT 'normal', -- urgent, high, normal, low
  supplier_id UUID REFERENCES public.suppliers(id),
  last_purchase_price DECIMAL(12,4),
  status TEXT DEFAULT 'pending', -- pending, ordered, ignored, cancelled
  purchase_order_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ,
  processed_by UUID REFERENCES auth.users(id)
);

-- ====================================
-- Movimenti Dettagliati (estensione)
-- ====================================

-- Aggiungi campi al movimento esistente
ALTER TABLE public.warehouse_movements 
  ADD COLUMN IF NOT EXISTS from_zone_id UUID REFERENCES public.warehouse_zones(id),
  ADD COLUMN IF NOT EXISTS to_zone_id UUID REFERENCES public.warehouse_zones(id),
  ADD COLUMN IF NOT EXISTS from_location_id UUID REFERENCES public.warehouse_locations(id),
  ADD COLUMN IF NOT EXISTS to_location_id UUID REFERENCES public.warehouse_locations(id),
  ADD COLUMN IF NOT EXISTS lot_id UUID REFERENCES public.inventory_lots(id),
  ADD COLUMN IF NOT EXISTS batch_number TEXT,
  ADD COLUMN IF NOT EXISTS barcode_scanned TEXT;

-- ====================================
-- Tracking Barcode/QR
-- ====================================

CREATE TABLE public.barcode_registry (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  barcode TEXT NOT NULL,
  barcode_type TEXT DEFAULT 'EAN13', -- EAN13, EAN8, CODE128, QR, DATAMATRIX
  entity_type TEXT NOT NULL, -- consumable, lot, location, warehouse
  entity_id UUID NOT NULL,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, barcode)
);

-- ====================================
-- Valutazione Inventario (FIFO/LIFO/Media)
-- ====================================

CREATE TABLE public.inventory_valuation (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  consumable_id UUID NOT NULL REFERENCES public.consumables(id),
  warehouse_id UUID REFERENCES public.warehouses(id),
  valuation_date DATE NOT NULL,
  valuation_method TEXT DEFAULT 'weighted_average', -- fifo, lifo, weighted_average
  quantity INTEGER NOT NULL,
  unit_value DECIMAL(12,4) NOT NULL,
  total_value DECIMAL(14,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, consumable_id, warehouse_id, valuation_date)
);

-- ====================================
-- Indexes
-- ====================================

CREATE INDEX idx_warehouse_zones_warehouse ON public.warehouse_zones(warehouse_id);
CREATE INDEX idx_warehouse_locations_zone ON public.warehouse_locations(zone_id);
CREATE INDEX idx_warehouse_locations_barcode ON public.warehouse_locations(barcode) WHERE barcode IS NOT NULL;
CREATE INDEX idx_inventory_lots_consumable ON public.inventory_lots(consumable_id);
CREATE INDEX idx_inventory_lots_expiry ON public.inventory_lots(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX idx_inventory_lots_status ON public.inventory_lots(status);
CREATE INDEX idx_inventory_by_location_warehouse ON public.inventory_by_location(warehouse_id);
CREATE INDEX idx_inventory_by_location_consumable ON public.inventory_by_location(consumable_id);
CREATE INDEX idx_stock_reservations_status ON public.stock_reservations(status) WHERE status = 'active';
CREATE INDEX idx_stock_reservations_reference ON public.stock_reservations(reference_type, reference_id);
CREATE INDEX idx_inventory_counts_status ON public.inventory_counts(status);
CREATE INDEX idx_reorder_suggestions_status ON public.reorder_suggestions(status);
CREATE INDEX idx_barcode_registry_barcode ON public.barcode_registry(barcode);
CREATE INDEX idx_barcode_registry_entity ON public.barcode_registry(entity_type, entity_id);

-- ====================================
-- RLS Policies
-- ====================================

ALTER TABLE public.warehouse_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_by_location ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_count_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reorder_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barcode_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_valuation ENABLE ROW LEVEL SECURITY;

-- Policies per warehouse_zones
CREATE POLICY "Users can view zones of their company" ON public.warehouse_zones FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage zones of their company" ON public.warehouse_zones FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per warehouse_locations
CREATE POLICY "Users can view locations of their company" ON public.warehouse_locations FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage locations of their company" ON public.warehouse_locations FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per inventory_lots
CREATE POLICY "Users can view lots of their company" ON public.inventory_lots FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage lots of their company" ON public.inventory_lots FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per inventory_by_location
CREATE POLICY "Users can view inventory of their company" ON public.inventory_by_location FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage inventory of their company" ON public.inventory_by_location FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per stock_reservations
CREATE POLICY "Users can view reservations of their company" ON public.stock_reservations FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage reservations of their company" ON public.stock_reservations FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per inventory_counts
CREATE POLICY "Users can view counts of their company" ON public.inventory_counts FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage counts of their company" ON public.inventory_counts FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per inventory_count_lines (tramite count_id)
CREATE POLICY "Users can view count lines" ON public.inventory_count_lines FOR SELECT USING (EXISTS (SELECT 1 FROM public.inventory_counts WHERE id = count_id AND company_id IN (SELECT get_user_companies(auth.uid()))));
CREATE POLICY "Users can manage count lines" ON public.inventory_count_lines FOR ALL USING (EXISTS (SELECT 1 FROM public.inventory_counts WHERE id = count_id AND company_id IN (SELECT get_user_companies(auth.uid()))));

-- Policies per reorder_suggestions
CREATE POLICY "Users can view suggestions of their company" ON public.reorder_suggestions FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage suggestions of their company" ON public.reorder_suggestions FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per barcode_registry
CREATE POLICY "Users can view barcodes of their company" ON public.barcode_registry FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage barcodes of their company" ON public.barcode_registry FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Policies per inventory_valuation
CREATE POLICY "Users can view valuation of their company" ON public.inventory_valuation FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can manage valuation of their company" ON public.inventory_valuation FOR ALL USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- ====================================
-- Functions
-- ====================================

-- Funzione per generare suggerimenti di riordino
CREATE OR REPLACE FUNCTION public.generate_reorder_suggestions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  r RECORD;
  avg_usage DECIMAL;
  suggested_qty INTEGER;
  priority_level TEXT;
BEGIN
  -- Per ogni articolo sotto scorta
  FOR r IN 
    SELECT 
      wi.company_id,
      wi.warehouse_id,
      wi.consumable_id,
      wi.quantity as current_qty,
      COALESCE(wi.min_quantity, c.min_quantity, 5) as min_qty,
      COALESCE(wi.max_quantity, c.max_quantity, 50) as max_qty,
      c.supplier,
      c.purchase_cost
    FROM warehouse_inventory wi
    JOIN consumables c ON c.id = wi.consumable_id
    WHERE wi.quantity <= COALESCE(wi.min_quantity, c.min_quantity, 5)
  LOOP
    -- Calcola utilizzo medio giornaliero dagli ultimi 30 giorni
    SELECT COALESCE(SUM(wm.quantity), 0) / 30.0
    INTO avg_usage
    FROM warehouse_movements wm
    WHERE wm.consumable_id = r.consumable_id
      AND wm.warehouse_id = r.warehouse_id
      AND wm.movement_type IN ('out', 'consumption')
      AND wm.created_at > now() - interval '30 days';

    -- Calcola quantità suggerita (porta al max o almeno a scorta sicurezza)
    suggested_qty := GREATEST(r.max_qty - r.current_qty, r.min_qty * 2);

    -- Determina priorità
    IF r.current_qty <= 0 THEN
      priority_level := 'urgent';
    ELSIF r.current_qty <= r.min_qty / 2 THEN
      priority_level := 'high';
    ELSE
      priority_level := 'normal';
    END IF;

    -- Inserisci o aggiorna suggerimento
    INSERT INTO reorder_suggestions (
      company_id, consumable_id, warehouse_id,
      current_quantity, min_quantity, max_quantity,
      suggested_quantity, avg_daily_usage, 
      days_of_stock, priority, last_purchase_price
    ) VALUES (
      r.company_id, r.consumable_id, r.warehouse_id,
      r.current_qty, r.min_qty, r.max_qty,
      suggested_qty, avg_usage,
      CASE WHEN avg_usage > 0 THEN r.current_qty / avg_usage ELSE 999 END,
      priority_level, r.purchase_cost
    )
    ON CONFLICT (company_id, consumable_id, warehouse_id) 
    WHERE status = 'pending'
    DO UPDATE SET
      current_quantity = EXCLUDED.current_quantity,
      suggested_quantity = EXCLUDED.suggested_quantity,
      avg_daily_usage = EXCLUDED.avg_daily_usage,
      days_of_stock = EXCLUDED.days_of_stock,
      priority = EXCLUDED.priority,
      created_at = now();
  END LOOP;
END;
$$;

-- Funzione per lookup barcode
CREATE OR REPLACE FUNCTION public.lookup_barcode(p_barcode TEXT, p_company_id UUID)
RETURNS TABLE(
  entity_type TEXT,
  entity_id UUID,
  entity_name TEXT,
  entity_details JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    br.entity_type,
    br.entity_id,
    CASE br.entity_type
      WHEN 'consumable' THEN (SELECT c.name FROM consumables c WHERE c.id = br.entity_id)
      WHEN 'lot' THEN (SELECT il.lot_number FROM inventory_lots il WHERE il.id = br.entity_id)
      WHEN 'location' THEN (SELECT wl.code FROM warehouse_locations wl WHERE wl.id = br.entity_id)
      WHEN 'warehouse' THEN (SELECT w.name FROM warehouses w WHERE w.id = br.entity_id)
    END as entity_name,
    CASE br.entity_type
      WHEN 'consumable' THEN (SELECT jsonb_build_object('sku', c.sku, 'type', c.consumable_type, 'quantity', c.quantity) FROM consumables c WHERE c.id = br.entity_id)
      WHEN 'lot' THEN (SELECT jsonb_build_object('batch', il.batch_number, 'expiry', il.expiry_date, 'remaining', il.quantity_remaining) FROM inventory_lots il WHERE il.id = br.entity_id)
      WHEN 'location' THEN (SELECT jsonb_build_object('aisle', wl.aisle, 'rack', wl.rack, 'shelf', wl.shelf) FROM warehouse_locations wl WHERE wl.id = br.entity_id)
      ELSE '{}'::jsonb
    END as entity_details
  FROM barcode_registry br
  WHERE br.barcode = p_barcode
    AND br.company_id = p_company_id;
END;
$$;
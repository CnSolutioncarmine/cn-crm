-- =====================================================
-- TABELLA MACCHINE (Parco Stampanti)
-- =====================================================
CREATE TYPE public.machine_status AS ENUM ('attiva', 'sospesa', 'dismessa', 'in_magazzino');
CREATE TYPE public.machine_ownership AS ENUM ('noleggio', 'vendita', 'comodato', 'demo');

CREATE TABLE public.machines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  
  -- Dati macchina
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  serial_number TEXT NOT NULL UNIQUE,
  machine_type public.machine_type NOT NULL DEFAULT 'colore',
  
  -- Installazione
  installation_date DATE,
  installation_address TEXT,
  installation_city TEXT,
  installation_province TEXT DEFAULT 'CE',
  installation_cap TEXT,
  
  -- Stato
  status public.machine_status NOT NULL DEFAULT 'attiva',
  ownership public.machine_ownership NOT NULL DEFAULT 'noleggio',
  
  -- Contatori iniziali
  initial_counter_bw INTEGER DEFAULT 0,
  initial_counter_color INTEGER DEFAULT 0,
  
  -- Contatori correnti (aggiornati dalle letture)
  current_counter_bw INTEGER DEFAULT 0,
  current_counter_color INTEGER DEFAULT 0,
  last_reading_date DATE,
  
  -- MPS Monitor
  mps_device_id TEXT,
  mps_last_sync TIMESTAMP WITH TIME ZONE,
  
  -- Costi
  purchase_cost NUMERIC(10,2) DEFAULT 0,
  residual_value NUMERIC(10,2) DEFAULT 0,
  
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_machines_client ON public.machines(client_id);
CREATE INDEX idx_machines_serial ON public.machines(serial_number);
CREATE INDEX idx_machines_status ON public.machines(status);

-- Trigger update
CREATE TRIGGER update_machines_updated_at
  BEFORE UPDATE ON public.machines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view machines"
  ON public.machines FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert machines"
  ON public.machines FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update machines"
  ON public.machines FOR UPDATE USING (true);

CREATE POLICY "HR/Admin can delete machines"
  ON public.machines FOR DELETE USING (is_hr_or_admin(auth.uid()));

-- =====================================================
-- TABELLA CONTRATTI
-- =====================================================
CREATE TYPE public.contract_type AS ENUM ('noleggio', 'full_service', 'pay_per_copy', 'assistenza');
CREATE TYPE public.contract_status AS ENUM ('bozza', 'attivo', 'sospeso', 'scaduto', 'cessato');

CREATE TABLE public.contracts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_number TEXT NOT NULL UNIQUE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  
  -- Tipo e stato
  contract_type public.contract_type NOT NULL DEFAULT 'noleggio',
  status public.contract_status NOT NULL DEFAULT 'bozza',
  
  -- Date
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  duration_months INTEGER NOT NULL DEFAULT 36,
  
  -- Canone
  monthly_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  
  -- Copie incluse
  included_copies_bw INTEGER DEFAULT 0,
  included_copies_color INTEGER DEFAULT 0,
  
  -- Costi copia extra
  extra_copy_cost_bw NUMERIC(10,4) DEFAULT 0.01,
  extra_copy_cost_color NUMERIC(10,4) DEFAULT 0.08,
  
  -- Servizi inclusi
  toner_included BOOLEAN DEFAULT true,
  assistance_included BOOLEAN DEFAULT true,
  parts_included BOOLEAN DEFAULT true,
  
  -- SLA
  sla public.sla_type DEFAULT '48h',
  
  -- Indicizzazione ISTAT
  istat_indexed BOOLEAN DEFAULT false,
  istat_percentage NUMERIC(5,2) DEFAULT 0,
  
  -- Penale risoluzione anticipata
  early_termination_penalty NUMERIC(10,2) DEFAULT 0,
  
  -- Rinnovo automatico
  auto_renewal BOOLEAN DEFAULT false,
  renewal_months INTEGER DEFAULT 12,
  
  -- Fatturazione
  billing_day INTEGER DEFAULT 1,
  last_billing_date DATE,
  
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_contracts_client ON public.contracts(client_id);
CREATE INDEX idx_contracts_machine ON public.contracts(machine_id);
CREATE INDEX idx_contracts_status ON public.contracts(status);
CREATE INDEX idx_contracts_end_date ON public.contracts(end_date);

-- Trigger update
CREATE TRIGGER update_contracts_updated_at
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per generare numero contratto
CREATE OR REPLACE FUNCTION public.generate_contract_number()
RETURNS TRIGGER AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(contract_number FROM 'CTR-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.contracts
  WHERE contract_number LIKE 'CTR-' || year_part || '-%';
  
  NEW.contract_number := 'CTR-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER generate_contract_number_trigger
  BEFORE INSERT ON public.contracts
  FOR EACH ROW
  WHEN (NEW.contract_number IS NULL OR NEW.contract_number = '')
  EXECUTE FUNCTION public.generate_contract_number();

-- RLS
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view contracts"
  ON public.contracts FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert contracts"
  ON public.contracts FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update contracts"
  ON public.contracts FOR UPDATE USING (true);

CREATE POLICY "HR/Admin can delete contracts"
  ON public.contracts FOR DELETE USING (is_hr_or_admin(auth.uid()));

-- =====================================================
-- TABELLA LETTURE CONTATORI
-- =====================================================
CREATE TYPE public.reading_source AS ENUM ('manuale', 'mps_monitor', 'email', 'portale');

CREATE TABLE public.meter_readings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  
  reading_date DATE NOT NULL,
  
  -- Contatori
  counter_bw INTEGER NOT NULL DEFAULT 0,
  counter_color INTEGER DEFAULT 0,
  
  -- Delta rispetto lettura precedente
  delta_bw INTEGER DEFAULT 0,
  delta_color INTEGER DEFAULT 0,
  
  -- Eccedenze
  excess_bw INTEGER DEFAULT 0,
  excess_color INTEGER DEFAULT 0,
  excess_cost NUMERIC(10,2) DEFAULT 0,
  
  -- Fonte
  source public.reading_source NOT NULL DEFAULT 'manuale',
  
  -- Fatturazione
  billed BOOLEAN DEFAULT false,
  billing_date DATE,
  invoice_number TEXT,
  
  notes TEXT,
  created_by UUID REFERENCES public.employees(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_readings_machine ON public.meter_readings(machine_id);
CREATE INDEX idx_readings_date ON public.meter_readings(reading_date);
CREATE INDEX idx_readings_billed ON public.meter_readings(billed);

-- RLS
ALTER TABLE public.meter_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view readings"
  ON public.meter_readings FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert readings"
  ON public.meter_readings FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update readings"
  ON public.meter_readings FOR UPDATE USING (true);

CREATE POLICY "HR/Admin can delete readings"
  ON public.meter_readings FOR DELETE USING (is_hr_or_admin(auth.uid()));

-- =====================================================
-- TABELLA TICKET ASSISTENZA
-- =====================================================
CREATE TYPE public.ticket_priority AS ENUM ('bassa', 'normale', 'alta', 'fermo_macchina');
CREATE TYPE public.ticket_status AS ENUM ('aperto', 'assegnato', 'in_lavorazione', 'in_attesa_ricambi', 'risolto', 'chiuso');
CREATE TYPE public.ticket_type AS ENUM ('guasto', 'manutenzione', 'installazione', 'ritiro', 'formazione', 'altro');

CREATE TABLE public.tickets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE RESTRICT,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  
  -- Tipo e priorità
  ticket_type public.ticket_type NOT NULL DEFAULT 'guasto',
  priority public.ticket_priority NOT NULL DEFAULT 'normale',
  status public.ticket_status NOT NULL DEFAULT 'aperto',
  
  -- Descrizione
  subject TEXT NOT NULL,
  description TEXT,
  
  -- Richiedente
  requester_name TEXT,
  requester_phone TEXT,
  requester_email TEXT,
  
  -- Assegnazione
  assigned_to UUID REFERENCES public.employees(id),
  assigned_at TIMESTAMP WITH TIME ZONE,
  
  -- Date
  opened_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  first_response_at TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  closed_at TIMESTAMP WITH TIME ZONE,
  
  -- SLA
  sla_due_at TIMESTAMP WITH TIME ZONE,
  sla_breached BOOLEAN DEFAULT false,
  
  -- Intervento
  intervention_type TEXT, -- on-site / remoto
  intervention_notes TEXT,
  parts_used JSONB DEFAULT '[]',
  labor_hours NUMERIC(5,2) DEFAULT 0,
  
  -- Costi
  parts_cost NUMERIC(10,2) DEFAULT 0,
  labor_cost NUMERIC(10,2) DEFAULT 0,
  billable BOOLEAN DEFAULT false,
  billed BOOLEAN DEFAULT false,
  
  -- Firma cliente
  customer_signature TEXT,
  customer_signature_date TIMESTAMP WITH TIME ZONE,
  
  notes TEXT,
  created_by UUID REFERENCES public.employees(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_tickets_client ON public.tickets(client_id);
CREATE INDEX idx_tickets_machine ON public.tickets(machine_id);
CREATE INDEX idx_tickets_assigned ON public.tickets(assigned_to);
CREATE INDEX idx_tickets_status ON public.tickets(status);
CREATE INDEX idx_tickets_priority ON public.tickets(priority);

-- Trigger update
CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Funzione per generare numero ticket
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
RETURNS TRIGGER AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
BEGIN
  year_part := to_char(now(), 'YYYY');
  SELECT COALESCE(MAX(CAST(SUBSTRING(ticket_number FROM 'TKT-[0-9]{4}-([0-9]+)') AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM public.tickets
  WHERE ticket_number LIKE 'TKT-' || year_part || '-%';
  
  NEW.ticket_number := 'TKT-' || year_part || '-' || LPAD(sequence_num::TEXT, 5, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER generate_ticket_number_trigger
  BEFORE INSERT ON public.tickets
  FOR EACH ROW
  WHEN (NEW.ticket_number IS NULL OR NEW.ticket_number = '')
  EXECUTE FUNCTION public.generate_ticket_number();

-- RLS
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view tickets"
  ON public.tickets FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert tickets"
  ON public.tickets FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update tickets"
  ON public.tickets FOR UPDATE USING (true);

CREATE POLICY "HR/Admin can delete tickets"
  ON public.tickets FOR DELETE USING (is_hr_or_admin(auth.uid()));

-- =====================================================
-- TABELLA MAGAZZINO CONSUMABILI
-- =====================================================
CREATE TYPE public.consumable_type AS ENUM ('toner', 'tamburo', 'vaschetta', 'fusore', 'rullo', 'altro');

CREATE TABLE public.consumables (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Prodotto
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  consumable_type public.consumable_type NOT NULL DEFAULT 'toner',
  color TEXT, -- nero, ciano, magenta, giallo
  
  -- Compatibilità
  compatible_brands TEXT[],
  compatible_models TEXT[],
  
  -- Magazzino
  quantity INTEGER NOT NULL DEFAULT 0,
  min_quantity INTEGER DEFAULT 5,
  max_quantity INTEGER DEFAULT 50,
  
  -- Costi
  purchase_cost NUMERIC(10,2) DEFAULT 0,
  sale_price NUMERIC(10,2) DEFAULT 0,
  
  -- Fornitore
  supplier TEXT,
  supplier_sku TEXT,
  
  -- Lotto
  batch_number TEXT,
  expiry_date DATE,
  
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_consumables_sku ON public.consumables(sku);
CREATE INDEX idx_consumables_type ON public.consumables(consumable_type);
CREATE INDEX idx_consumables_quantity ON public.consumables(quantity);

-- Trigger update
CREATE TRIGGER update_consumables_updated_at
  BEFORE UPDATE ON public.consumables
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.consumables ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view consumables"
  ON public.consumables FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert consumables"
  ON public.consumables FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated users can update consumables"
  ON public.consumables FOR UPDATE USING (true);

CREATE POLICY "HR/Admin can delete consumables"
  ON public.consumables FOR DELETE USING (is_hr_or_admin(auth.uid()));

-- =====================================================
-- TABELLA MOVIMENTI MAGAZZINO
-- =====================================================
CREATE TYPE public.stock_movement_type AS ENUM ('carico', 'scarico', 'reso', 'rettifica');

CREATE TABLE public.stock_movements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE RESTRICT,
  
  movement_type public.stock_movement_type NOT NULL,
  quantity INTEGER NOT NULL,
  
  -- Riferimenti
  machine_id UUID REFERENCES public.machines(id),
  client_id UUID REFERENCES public.clients(id),
  ticket_id UUID REFERENCES public.tickets(id),
  shipment_id UUID REFERENCES public.shipments(id),
  
  -- Costo
  unit_cost NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) DEFAULT 0,
  
  notes TEXT,
  created_by UUID REFERENCES public.employees(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indici
CREATE INDEX idx_stock_movements_consumable ON public.stock_movements(consumable_id);
CREATE INDEX idx_stock_movements_date ON public.stock_movements(created_at);

-- RLS
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view stock movements"
  ON public.stock_movements FOR SELECT USING (true);

CREATE POLICY "Authenticated users can insert stock movements"
  ON public.stock_movements FOR INSERT WITH CHECK (true);

CREATE POLICY "HR/Admin can delete stock movements"
  ON public.stock_movements FOR DELETE USING (is_hr_or_admin(auth.uid()));
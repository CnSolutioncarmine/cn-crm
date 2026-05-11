
-- Aggiungo colonne mancanti a invoices (se non esistono)
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS invoice_type TEXT DEFAULT 'misto';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS period_start DATE;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS period_end DATE;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS generated_automatically BOOLEAN DEFAULT false;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS generation_batch_id UUID;

-- Creo tabella invoice_lines se non esiste
CREATE TABLE IF NOT EXISTS public.invoice_lines (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  contract_id UUID REFERENCES public.contracts(id),
  machine_id UUID REFERENCES public.machines(id),
  ticket_id UUID REFERENCES public.tickets(id),
  meter_reading_id UUID REFERENCES public.meter_readings(id),
  line_type TEXT NOT NULL DEFAULT 'altro',
  description TEXT NOT NULL,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,4) NOT NULL,
  discount_percent NUMERIC(5,2) DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  copies_from INTEGER,
  copies_to INTEGER,
  included_copies INTEGER,
  excess_copies INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Creo tabella billing_schedules se non esiste
CREATE TABLE IF NOT EXISTS public.billing_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  billing_type TEXT NOT NULL DEFAULT 'entrambi',
  frequency TEXT NOT NULL DEFAULT 'mensile',
  next_billing_date DATE NOT NULL,
  last_billing_date DATE,
  last_invoice_id UUID REFERENCES public.invoices(id),
  is_active BOOLEAN DEFAULT true,
  billing_day INTEGER,
  advance_billing BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Vista Redditività Contratti
CREATE OR REPLACE VIEW public.contract_profitability AS
SELECT 
  c.id AS contract_id,
  c.contract_number,
  c.client_id,
  cl.company_name AS client_name,
  c.contract_type,
  c.status,
  c.start_date,
  c.end_date,
  c.monthly_fee,
  c.duration_months,
  (c.monthly_fee * c.duration_months) AS total_fee_revenue,
  COALESCE((
    SELECT SUM(mr.excess_cost)
    FROM public.meter_readings mr
    WHERE mr.contract_id = c.id AND mr.billed = true
  ), 0) AS total_excess_revenue,
  COALESCE((
    SELECT COUNT(*) * 50
    FROM public.tickets t
    WHERE t.contract_id = c.id
  ), 0) AS estimated_intervention_cost,
  (SELECT COUNT(*) FROM public.tickets t WHERE t.contract_id = c.id) AS total_interventions,
  COALESCE((
    SELECT SUM(mr.delta_bw + mr.delta_color)
    FROM public.meter_readings mr
    WHERE mr.contract_id = c.id
  ), 0) AS total_copies,
  c.company_id,
  c.created_at
FROM public.contracts c
LEFT JOIN public.clients cl ON c.client_id = cl.id;

-- Funzione per generare numero fattura
CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_company_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  year_part TEXT;
  next_number INTEGER;
  result TEXT;
BEGIN
  year_part := TO_CHAR(CURRENT_DATE, 'YYYY');
  
  SELECT COALESCE(MAX(
    CASE 
      WHEN invoice_number ~ ('^FT' || year_part || '-[0-9]+$')
      THEN CAST(SUBSTRING(invoice_number FROM 8) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO next_number
  FROM invoices
  WHERE company_id = p_company_id
    AND invoice_number LIKE 'FT' || year_part || '-%';
  
  result := 'FT' || year_part || '-' || LPAD(next_number::text, 5, '0');
  RETURN result;
END;
$$;

-- Trigger per calcolo totali riga
CREATE OR REPLACE FUNCTION public.calculate_invoice_line_total()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.line_total := ROUND((NEW.quantity * NEW.unit_price) * (1 - COALESCE(NEW.discount_percent, 0) / 100), 2);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_calc_line_total ON public.invoice_lines;
CREATE TRIGGER trigger_calc_line_total
  BEFORE INSERT OR UPDATE ON public.invoice_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_invoice_line_total();

-- Trigger per aggiornare totali fattura
CREATE OR REPLACE FUNCTION public.update_invoice_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_subtotal NUMERIC(12,2);
  v_vat_rate NUMERIC(5,2);
  v_invoice_id UUID;
BEGIN
  v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);
  
  SELECT COALESCE(SUM(line_total), 0) INTO v_subtotal
  FROM public.invoice_lines
  WHERE invoice_id = v_invoice_id;
  
  SELECT vat_rate INTO v_vat_rate
  FROM public.invoices
  WHERE id = v_invoice_id;
  
  UPDATE public.invoices
  SET 
    subtotal = v_subtotal,
    vat_amount = ROUND(v_subtotal * v_vat_rate / 100, 2),
    total_amount = ROUND(v_subtotal * (1 + v_vat_rate / 100), 2),
    updated_at = now()
  WHERE id = v_invoice_id;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trigger_update_invoice_totals ON public.invoice_lines;
CREATE TRIGGER trigger_update_invoice_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.invoice_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.update_invoice_totals();

-- Indici
CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice ON public.invoice_lines(invoice_id);
CREATE INDEX IF NOT EXISTS idx_billing_schedules_contract ON public.billing_schedules(contract_id);
CREATE INDEX IF NOT EXISTS idx_billing_schedules_next ON public.billing_schedules(next_billing_date) WHERE is_active = true;

-- RLS per invoice_lines
ALTER TABLE public.invoice_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view invoice lines" ON public.invoice_lines;
CREATE POLICY "Users can view invoice lines"
  ON public.invoice_lines FOR SELECT
  USING (invoice_id IN (SELECT id FROM public.invoices WHERE company_id IN (SELECT get_user_companies(auth.uid()))));

DROP POLICY IF EXISTS "Users can manage invoice lines" ON public.invoice_lines;
CREATE POLICY "Users can manage invoice lines"
  ON public.invoice_lines FOR ALL
  USING (invoice_id IN (SELECT id FROM public.invoices WHERE company_id IN (SELECT get_user_companies(auth.uid()))));

-- RLS per billing_schedules
ALTER TABLE public.billing_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view billing schedules" ON public.billing_schedules;
CREATE POLICY "Users can view billing schedules"
  ON public.billing_schedules FOR SELECT
  USING (company_id IN (SELECT get_user_companies(auth.uid())));

DROP POLICY IF EXISTS "Users can manage billing schedules" ON public.billing_schedules;
CREATE POLICY "Users can manage billing schedules"
  ON public.billing_schedules FOR ALL
  USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- Trigger updated_at per billing_schedules
DROP TRIGGER IF EXISTS update_billing_schedules_updated_at ON public.billing_schedules;
CREATE TRIGGER update_billing_schedules_updated_at
  BEFORE UPDATE ON public.billing_schedules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- DDT Conto Noleggio
-- =====================================================

-- Sequence helper function
CREATE OR REPLACE FUNCTION public.generate_rental_ddt_number(p_company_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_year TEXT;
  v_next INT;
  v_number TEXT;
BEGIN
  v_year := to_char(now(), 'YY');
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(ddt_number FROM 'DDTN(\d+)/' || v_year) AS INTEGER)
  ), 0) + 1
  INTO v_next
  FROM public.rental_ddts
  WHERE company_id = p_company_id
    AND ddt_number LIKE 'DDTN%/' || v_year;
  v_number := 'DDTN' || LPAD(v_next::TEXT, 4, '0') || '/' || v_year;
  RETURN v_number;
END;
$$;

-- Header table
CREATE TABLE public.rental_ddts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL,
  ddt_number TEXT NOT NULL,
  ddt_date DATE NOT NULL DEFAULT CURRENT_DATE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  client_location_id UUID REFERENCES public.client_locations(id) ON DELETE SET NULL,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
  causale TEXT NOT NULL DEFAULT 'Conto Noleggio',
  transport_reason TEXT,
  transport_notes TEXT,
  notes TEXT,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | confirmed | cancelled
  pdf_url TEXT,
  contract_ddt_cost_id UUID REFERENCES public.contract_ddt_costs(id) ON DELETE SET NULL,
  created_by UUID,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, ddt_number)
);

CREATE INDEX idx_rental_ddts_company ON public.rental_ddts(company_id);
CREATE INDEX idx_rental_ddts_contract ON public.rental_ddts(contract_id);
CREATE INDEX idx_rental_ddts_client ON public.rental_ddts(client_id);
CREATE INDEX idx_rental_ddts_status ON public.rental_ddts(status);
CREATE INDEX idx_rental_ddts_date ON public.rental_ddts(ddt_date);

-- Lines table
CREATE TABLE public.rental_ddt_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ddt_id UUID NOT NULL REFERENCES public.rental_ddts(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity NUMERIC NOT NULL DEFAULT 1,
  unit_cost NUMERIC NOT NULL DEFAULT 0,
  line_total NUMERIC NOT NULL DEFAULT 0,
  position INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rental_ddt_lines_ddt ON public.rental_ddt_lines(ddt_id);

-- Auto numbering trigger
CREATE OR REPLACE FUNCTION public.set_rental_ddt_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.ddt_number IS NULL OR NEW.ddt_number = '' THEN
    NEW.ddt_number := public.generate_rental_ddt_number(NEW.company_id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_rental_ddt_number_trg
  BEFORE INSERT ON public.rental_ddts
  FOR EACH ROW EXECUTE FUNCTION public.set_rental_ddt_number();

-- Recalculate total on line changes
CREATE OR REPLACE FUNCTION public.recalc_rental_ddt_total()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ddt_id UUID;
  v_total NUMERIC;
BEGIN
  v_ddt_id := COALESCE(NEW.ddt_id, OLD.ddt_id);
  SELECT COALESCE(SUM(line_total), 0)
    INTO v_total
    FROM public.rental_ddt_lines
   WHERE ddt_id = v_ddt_id;
  UPDATE public.rental_ddts
     SET total_amount = v_total,
         updated_at = now()
   WHERE id = v_ddt_id;

  -- Sync to contract_ddt_costs if confirmed
  UPDATE public.contract_ddt_costs cdc
     SET amount = v_total, updated_at = now()
   FROM public.rental_ddts rd
   WHERE rd.id = v_ddt_id
     AND rd.status = 'confirmed'
     AND cdc.id = rd.contract_ddt_cost_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER recalc_rental_ddt_total_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.rental_ddt_lines
  FOR EACH ROW EXECUTE FUNCTION public.recalc_rental_ddt_total();

-- Compute line_total before insert/update
CREATE OR REPLACE FUNCTION public.compute_rental_ddt_line_total()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.line_total := COALESCE(NEW.quantity, 0) * COALESCE(NEW.unit_cost, 0);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER compute_rental_ddt_line_total_trg
  BEFORE INSERT OR UPDATE ON public.rental_ddt_lines
  FOR EACH ROW EXECUTE FUNCTION public.compute_rental_ddt_line_total();

-- Sync to contract_ddt_costs on status change
CREATE OR REPLACE FUNCTION public.sync_rental_ddt_to_contract_cost()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = OLD.status AND NEW.total_amount = OLD.total_amount AND NEW.contract_id = OLD.contract_id THEN
    RETURN NEW;
  END IF;

  -- Cancelled or no contract: remove linked cost
  IF NEW.status = 'cancelled' OR NEW.contract_id IS NULL THEN
    IF NEW.contract_ddt_cost_id IS NOT NULL THEN
      DELETE FROM public.contract_ddt_costs WHERE id = NEW.contract_ddt_cost_id;
      NEW.contract_ddt_cost_id := NULL;
    END IF;
    RETURN NEW;
  END IF;

  -- Confirmed: upsert cost
  IF NEW.status = 'confirmed' AND NEW.contract_id IS NOT NULL THEN
    IF NEW.contract_ddt_cost_id IS NOT NULL THEN
      UPDATE public.contract_ddt_costs
         SET document_date = NEW.ddt_date,
             document_number = NEW.ddt_number,
             description = COALESCE(NEW.transport_reason, 'DDT Conto Noleggio'),
             amount = NEW.total_amount,
             contract_id = NEW.contract_id,
             updated_at = now()
       WHERE id = NEW.contract_ddt_cost_id;
    ELSE
      INSERT INTO public.contract_ddt_costs (
        contract_id, company_id, document_date, document_number,
        description, cost_type, amount, notes, created_by
      ) VALUES (
        NEW.contract_id, NEW.company_id, NEW.ddt_date, NEW.ddt_number,
        COALESCE(NEW.transport_reason, 'DDT Conto Noleggio'),
        'noleggio_ddt', NEW.total_amount, NEW.notes, NEW.created_by
      ) RETURNING id INTO v_cost_id;
      NEW.contract_ddt_cost_id := v_cost_id;
    END IF;
    IF NEW.confirmed_at IS NULL THEN
      NEW.confirmed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER sync_rental_ddt_to_contract_cost_trg
  BEFORE UPDATE OR INSERT ON public.rental_ddts
  FOR EACH ROW EXECUTE FUNCTION public.sync_rental_ddt_to_contract_cost();

-- updated_at triggers
CREATE TRIGGER update_rental_ddts_updated_at
  BEFORE UPDATE ON public.rental_ddts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Cleanup linked cost on delete
CREATE OR REPLACE FUNCTION public.cleanup_rental_ddt_cost()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.contract_ddt_cost_id IS NOT NULL THEN
    DELETE FROM public.contract_ddt_costs WHERE id = OLD.contract_ddt_cost_id;
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER cleanup_rental_ddt_cost_trg
  BEFORE DELETE ON public.rental_ddts
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_rental_ddt_cost();

-- RLS
ALTER TABLE public.rental_ddts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_ddt_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view rental_ddts of own company"
  ON public.rental_ddts FOR SELECT TO authenticated
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Authenticated can insert rental_ddts of own company"
  ON public.rental_ddts FOR INSERT TO authenticated
  WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Authenticated can update rental_ddts of own company"
  ON public.rental_ddts FOR UPDATE TO authenticated
  USING (company_id IN (SELECT public.get_user_companies(auth.uid())))
  WITH CHECK (company_id IN (SELECT public.get_user_companies(auth.uid())));

CREATE POLICY "Admin can delete rental_ddts"
  ON public.rental_ddts FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view rental_ddt_lines"
  ON public.rental_ddt_lines FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.rental_ddts rd
    WHERE rd.id = rental_ddt_lines.ddt_id
      AND rd.company_id IN (SELECT public.get_user_companies(auth.uid()))
  ));

CREATE POLICY "Authenticated can manage rental_ddt_lines"
  ON public.rental_ddt_lines FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.rental_ddts rd
    WHERE rd.id = rental_ddt_lines.ddt_id
      AND rd.company_id IN (SELECT public.get_user_companies(auth.uid()))
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.rental_ddts rd
    WHERE rd.id = rental_ddt_lines.ddt_id
      AND rd.company_id IN (SELECT public.get_user_companies(auth.uid()))
  ));

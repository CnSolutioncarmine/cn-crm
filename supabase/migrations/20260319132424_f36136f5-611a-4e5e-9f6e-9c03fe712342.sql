
-- =====================================================
-- FASE 1: Tabella intervention_costs
-- =====================================================
CREATE TABLE public.intervention_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  contract_id UUID REFERENCES public.contracts(id) ON DELETE SET NULL,
  company_id UUID NOT NULL,
  -- Costi tecnico
  technician_hourly_rate NUMERIC NOT NULL DEFAULT 0,
  regular_hours NUMERIC NOT NULL DEFAULT 0,
  overtime_hours NUMERIC NOT NULL DEFAULT 0,
  overtime_multiplier NUMERIC NOT NULL DEFAULT 1.5,
  travel_surcharge NUMERIC NOT NULL DEFAULT 0,
  total_technician_cost NUMERIC GENERATED ALWAYS AS (
    (regular_hours * technician_hourly_rate) + (overtime_hours * technician_hourly_rate * overtime_multiplier) + travel_surcharge
  ) STORED,
  -- Costi automezzo
  vehicle_fixed_cost NUMERIC NOT NULL DEFAULT 0,
  vehicle_km NUMERIC NOT NULL DEFAULT 0,
  vehicle_km_rate NUMERIC NOT NULL DEFAULT 0,
  vehicle_forfait NUMERIC NOT NULL DEFAULT 0,
  total_vehicle_cost NUMERIC GENERATED ALWAYS AS (
    vehicle_fixed_cost + (vehicle_km * vehicle_km_rate) + vehicle_forfait
  ) STORED,
  -- Costi attrezzature
  equipment_cost NUMERIC NOT NULL DEFAULT 0,
  consumables_cost NUMERIC NOT NULL DEFAULT 0,
  spare_parts_cost NUMERIC NOT NULL DEFAULT 0,
  total_equipment_cost NUMERIC GENERATED ALWAYS AS (
    equipment_cost + consumables_cost + spare_parts_cost
  ) STORED,
  -- Altri costi
  external_expenses NUMERIC NOT NULL DEFAULT 0,
  tolls_parking NUMERIC NOT NULL DEFAULT 0,
  other_costs NUMERIC NOT NULL DEFAULT 0,
  other_costs_notes TEXT,
  total_other_costs NUMERIC GENERATED ALWAYS AS (
    external_expenses + tolls_parking + other_costs
  ) STORED,
  -- Totale complessivo
  total_cost NUMERIC GENERATED ALWAYS AS (
    (regular_hours * technician_hourly_rate) + (overtime_hours * technician_hourly_rate * overtime_multiplier) + travel_surcharge
    + vehicle_fixed_cost + (vehicle_km * vehicle_km_rate) + vehicle_forfait
    + equipment_cost + consumables_cost + spare_parts_cost
    + external_expenses + tolls_parking + other_costs
  ) STORED,
  -- Metadata
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(ticket_id)
);

-- Indici
CREATE INDEX idx_intervention_costs_contract ON public.intervention_costs(contract_id);
CREATE INDEX idx_intervention_costs_company ON public.intervention_costs(company_id);

-- RLS
ALTER TABLE public.intervention_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access on intervention_costs"
  ON public.intervention_costs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Responsabile tecnico full access on intervention_costs"
  ON public.intervention_costs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'responsabile_tecnico'))
  WITH CHECK (public.has_role(auth.uid(), 'responsabile_tecnico'));

CREATE POLICY "Authenticated users can view intervention_costs"
  ON public.intervention_costs FOR SELECT TO authenticated
  USING (true);

-- Trigger updated_at
CREATE TRIGGER update_intervention_costs_updated_at
  BEFORE UPDATE ON public.intervention_costs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger audit
CREATE TRIGGER audit_intervention_costs
  AFTER INSERT OR UPDATE OR DELETE ON public.intervention_costs
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- =====================================================
-- FASE 1b: Tabella contract_ddt_costs
-- =====================================================
CREATE TABLE public.contract_ddt_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  company_id UUID NOT NULL,
  document_date DATE NOT NULL,
  document_number TEXT,
  description TEXT,
  cost_type TEXT NOT NULL DEFAULT 'noleggio',
  amount NUMERIC NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_contract_ddt_costs_contract ON public.contract_ddt_costs(contract_id);
CREATE INDEX idx_contract_ddt_costs_company ON public.contract_ddt_costs(company_id);

ALTER TABLE public.contract_ddt_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access on contract_ddt_costs"
  ON public.contract_ddt_costs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can view contract_ddt_costs"
  ON public.contract_ddt_costs FOR SELECT TO authenticated
  USING (true);

CREATE TRIGGER update_contract_ddt_costs_updated_at
  BEFORE UPDATE ON public.contract_ddt_costs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER audit_contract_ddt_costs
  AFTER INSERT OR UPDATE OR DELETE ON public.contract_ddt_costs
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

-- =====================================================
-- FASE 1c: RPC per analytics contratto
-- =====================================================
CREATE OR REPLACE FUNCTION public.get_contract_cost_analytics(p_contract_id UUID)
RETURNS JSON
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
  v_intervention_count INT;
  v_total_technician NUMERIC;
  v_total_vehicle NUMERIC;
  v_total_equipment NUMERIC;
  v_total_other NUMERIC;
  v_total_intervention NUMERIC;
  v_total_ddt NUMERIC;
  v_total_costs NUMERIC;
  v_contract_value NUMERIC;
  v_monthly_fee NUMERIC;
  v_duration_months INT;
  v_start_date DATE;
  v_end_date DATE;
  v_elapsed_months NUMERIC;
  v_margin NUMERIC;
  v_margin_pct NUMERIC;
  v_avg_cost_per_intervention NUMERIC;
  v_avg_interventions_per_month NUMERIC;
  v_projected_annual_cost NUMERIC;
  v_monthly_costs JSON;
BEGIN
  -- Aggregazione costi intervento
  SELECT 
    COUNT(*),
    COALESCE(SUM(total_technician_cost), 0),
    COALESCE(SUM(total_vehicle_cost), 0),
    COALESCE(SUM(total_equipment_cost), 0),
    COALESCE(SUM(total_other_costs), 0),
    COALESCE(SUM(total_cost), 0)
  INTO v_intervention_count, v_total_technician, v_total_vehicle, v_total_equipment, v_total_other, v_total_intervention
  FROM intervention_costs
  WHERE contract_id = p_contract_id;

  -- Totale DDT
  SELECT COALESCE(SUM(amount), 0)
  INTO v_total_ddt
  FROM contract_ddt_costs
  WHERE contract_id = p_contract_id;

  v_total_costs := v_total_intervention + v_total_ddt;

  -- Dati contratto
  SELECT 
    COALESCE(c.monthly_fee, 0),
    c.start_date,
    c.end_date,
    CASE 
      WHEN c.end_date IS NOT NULL AND c.start_date IS NOT NULL 
      THEN EXTRACT(YEAR FROM AGE(c.end_date, c.start_date)) * 12 + EXTRACT(MONTH FROM AGE(c.end_date, c.start_date))
      ELSE 12 
    END
  INTO v_monthly_fee, v_start_date, v_end_date, v_duration_months
  FROM contracts c
  WHERE c.id = p_contract_id;

  v_contract_value := v_monthly_fee * GREATEST(v_duration_months, 1);

  -- Mesi trascorsi
  IF v_start_date IS NOT NULL THEN
    v_elapsed_months := GREATEST(EXTRACT(YEAR FROM AGE(CURRENT_DATE, v_start_date)) * 12 + EXTRACT(MONTH FROM AGE(CURRENT_DATE, v_start_date)), 1);
  ELSE
    v_elapsed_months := 1;
  END IF;

  -- Ricavi = canone * mesi trascorsi (semplificato)
  v_margin := (v_monthly_fee * v_elapsed_months) - v_total_costs;
  v_margin_pct := CASE WHEN (v_monthly_fee * v_elapsed_months) > 0 
    THEN ROUND((v_margin / (v_monthly_fee * v_elapsed_months)) * 100, 1) 
    ELSE 0 END;

  -- Previsioni
  v_avg_cost_per_intervention := CASE WHEN v_intervention_count > 0 THEN v_total_intervention / v_intervention_count ELSE 0 END;
  v_avg_interventions_per_month := CASE WHEN v_elapsed_months > 0 THEN v_intervention_count::NUMERIC / v_elapsed_months ELSE 0 END;
  v_projected_annual_cost := (v_total_costs / GREATEST(v_elapsed_months, 1)) * 12;

  -- Costi mensili (ultimi 12 mesi)
  SELECT json_agg(row_to_json(m))
  INTO v_monthly_costs
  FROM (
    SELECT 
      TO_CHAR(DATE_TRUNC('month', ic.created_at), 'YYYY-MM') as month,
      SUM(ic.total_cost) as intervention_cost,
      COALESCE((SELECT SUM(d.amount) FROM contract_ddt_costs d WHERE d.contract_id = p_contract_id AND DATE_TRUNC('month', d.document_date::timestamp) = DATE_TRUNC('month', ic.created_at)), 0) as ddt_cost
    FROM intervention_costs ic
    WHERE ic.contract_id = p_contract_id
      AND ic.created_at > NOW() - INTERVAL '12 months'
    GROUP BY DATE_TRUNC('month', ic.created_at)
    ORDER BY month
  ) m;

  result := json_build_object(
    'intervention_count', v_intervention_count,
    'total_technician_cost', v_total_technician,
    'total_vehicle_cost', v_total_vehicle,
    'total_equipment_cost', v_total_equipment,
    'total_other_costs', v_total_other,
    'total_intervention_cost', v_total_intervention,
    'total_ddt_cost', v_total_ddt,
    'total_costs', v_total_costs,
    'contract_value', v_contract_value,
    'monthly_fee', v_monthly_fee,
    'revenue', v_monthly_fee * v_elapsed_months,
    'margin', v_margin,
    'margin_percent', v_margin_pct,
    'elapsed_months', v_elapsed_months,
    'duration_months', v_duration_months,
    'avg_cost_per_intervention', ROUND(v_avg_cost_per_intervention, 2),
    'avg_interventions_per_month', ROUND(v_avg_interventions_per_month, 2),
    'projected_annual_cost', ROUND(v_projected_annual_cost, 2),
    'projected_end_cost', ROUND((v_total_costs / GREATEST(v_elapsed_months, 1)) * GREATEST(v_duration_months, 1), 2),
    'projected_end_margin', ROUND(v_contract_value - (v_total_costs / GREATEST(v_elapsed_months, 1)) * GREATEST(v_duration_months, 1), 2),
    'monthly_costs', COALESCE(v_monthly_costs, '[]'::json)
  );

  RETURN result;
END;
$$;

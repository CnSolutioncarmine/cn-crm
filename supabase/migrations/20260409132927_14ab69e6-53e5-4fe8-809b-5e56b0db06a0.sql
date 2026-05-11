
-- 1. Create contract_groups table
CREATE TABLE public.contract_groups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  group_name TEXT NOT NULL,
  total_monthly_fee NUMERIC NOT NULL DEFAULT 0,
  billing_type TEXT,
  payment_terms TEXT,
  duration_months INTEGER NOT NULL DEFAULT 12,
  start_date DATE,
  end_date DATE,
  bank_practice_number TEXT,
  bank_received_amount NUMERIC DEFAULT 0,
  financing_type TEXT DEFAULT 'diretto',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Enable RLS
ALTER TABLE public.contract_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view contract groups of their company"
  ON public.contract_groups FOR SELECT
  TO authenticated
  USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can create contract groups for their company"
  ON public.contract_groups FOR INSERT
  TO authenticated
  WITH CHECK (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can update contract groups of their company"
  ON public.contract_groups FOR UPDATE
  TO authenticated
  USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Users can delete contract groups of their company"
  ON public.contract_groups FOR DELETE
  TO authenticated
  USING (public.user_belongs_to_company(company_id));

-- 3. Trigger for updated_at
CREATE TRIGGER update_contract_groups_updated_at
  BEFORE UPDATE ON public.contract_groups
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Add columns to contracts
ALTER TABLE public.contracts
  ADD COLUMN contract_group_id UUID REFERENCES public.contract_groups(id) ON DELETE SET NULL,
  ADD COLUMN group_fee_share NUMERIC;

-- 5. Index for fast lookup
CREATE INDEX idx_contracts_contract_group_id ON public.contracts(contract_group_id) WHERE contract_group_id IS NOT NULL;

-- 6. Update get_contract_cost_analytics to use group_fee_share
CREATE OR REPLACE FUNCTION public.get_contract_cost_analytics(p_contract_id UUID)
RETURNS JSON
LANGUAGE plpgsql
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
  v_total_travel_time_cost NUMERIC;
  v_total_ddt NUMERIC;
  v_total_machine_cost NUMERIC;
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
  v_contract_type TEXT;
  v_bank_received_amount NUMERIC;
  v_group_fee_share NUMERIC;
  v_effective_monthly_fee NUMERIC;
BEGIN
  SELECT 
    COUNT(*),
    COALESCE(SUM(total_technician_cost), 0),
    COALESCE(SUM(total_vehicle_cost), 0),
    COALESCE(SUM(total_equipment_cost), 0),
    COALESCE(SUM(total_other_costs), 0),
    COALESCE(SUM(total_cost), 0),
    COALESCE(SUM(travel_time_cost), 0)
  INTO v_intervention_count, v_total_technician, v_total_vehicle, v_total_equipment, v_total_other, v_total_intervention, v_total_travel_time_cost
  FROM intervention_costs
  WHERE contract_id = p_contract_id;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_total_ddt
  FROM contract_ddt_costs
  WHERE contract_id = p_contract_id;

  SELECT COALESCE(SUM(DISTINCT m.purchase_cost), 0)
  INTO v_total_machine_cost
  FROM machines m
  JOIN contract_machines cm ON cm.machine_id = m.id
  WHERE cm.contract_id = p_contract_id
    AND m.purchase_cost IS NOT NULL;

  v_total_costs := v_total_intervention + v_total_ddt + v_total_machine_cost;

  SELECT 
    COALESCE(c.monthly_fee, 0),
    c.start_date,
    c.end_date,
    c.contract_type,
    COALESCE(c.bank_received_amount, 0),
    c.group_fee_share,
    CASE 
      WHEN c.end_date IS NOT NULL AND c.start_date IS NOT NULL 
      THEN EXTRACT(YEAR FROM AGE(c.end_date, c.start_date)) * 12 + EXTRACT(MONTH FROM AGE(c.end_date, c.start_date))
      ELSE 12 
    END
  INTO v_monthly_fee, v_start_date, v_end_date, v_contract_type, v_bank_received_amount, v_group_fee_share, v_duration_months
  FROM contracts c
  WHERE c.id = p_contract_id;

  -- Determine effective monthly fee: use group_fee_share if contract is in a bundle
  v_effective_monthly_fee := COALESCE(v_group_fee_share, v_monthly_fee);

  IF v_contract_type = 'noleggio_finanziato' AND v_bank_received_amount > 0 AND v_group_fee_share IS NULL THEN
    v_contract_value := v_bank_received_amount;
  ELSE
    v_contract_value := v_effective_monthly_fee * GREATEST(v_duration_months, 1);
  END IF;

  IF v_start_date IS NOT NULL THEN
    v_elapsed_months := GREATEST(EXTRACT(YEAR FROM AGE(CURRENT_DATE, v_start_date)) * 12 + EXTRACT(MONTH FROM AGE(CURRENT_DATE, v_start_date)), 1);
  ELSE
    v_elapsed_months := 1;
  END IF;

  v_margin := CASE 
    WHEN v_contract_type = 'noleggio_finanziato' AND v_bank_received_amount > 0 AND v_group_fee_share IS NULL
    THEN v_bank_received_amount - v_total_costs
    ELSE (v_effective_monthly_fee * v_elapsed_months) - v_total_costs
  END;
  
  v_margin_pct := CASE 
    WHEN v_contract_type = 'noleggio_finanziato' AND v_bank_received_amount > 0 AND v_group_fee_share IS NULL
    THEN CASE WHEN v_bank_received_amount > 0 THEN ROUND((v_margin / v_bank_received_amount) * 100, 1) ELSE 0 END
    ELSE CASE WHEN (v_effective_monthly_fee * v_elapsed_months) > 0 THEN ROUND((v_margin / (v_effective_monthly_fee * v_elapsed_months)) * 100, 1) ELSE 0 END
  END;

  v_avg_cost_per_intervention := CASE WHEN v_intervention_count > 0 THEN v_total_intervention / v_intervention_count ELSE 0 END;
  v_avg_interventions_per_month := CASE WHEN v_elapsed_months > 0 THEN v_intervention_count::NUMERIC / v_elapsed_months ELSE 0 END;
  v_projected_annual_cost := (v_total_costs / GREATEST(v_elapsed_months, 1)) * 12;

  SELECT json_agg(row_to_json(m))
  INTO v_monthly_costs
  FROM (
    SELECT 
      mo.month_start,
      TO_CHAR(mo.month_start, 'YYYY-MM') as month,
      COALESCE(mo.intervention_cost, 0) as intervention_cost,
      COALESCE((SELECT SUM(d.amount) FROM contract_ddt_costs d WHERE d.contract_id = p_contract_id AND DATE_TRUNC('month', d.document_date::timestamp) = mo.month_start), 0) as ddt_cost
    FROM (
      SELECT 
        DATE_TRUNC('month', ic.created_at) as month_start,
        SUM(ic.total_cost) as intervention_cost
      FROM intervention_costs ic
      WHERE ic.contract_id = p_contract_id
        AND ic.created_at > NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', ic.created_at)
    ) mo
    ORDER BY mo.month_start
  ) m;

  result := json_build_object(
    'intervention_count', v_intervention_count,
    'total_technician_cost', v_total_technician,
    'total_travel_time_cost', v_total_travel_time_cost,
    'total_vehicle_cost', v_total_vehicle,
    'total_equipment_cost', v_total_equipment,
    'total_other_costs', v_total_other,
    'total_intervention_cost', v_total_intervention,
    'total_ddt_cost', v_total_ddt,
    'total_machine_cost', v_total_machine_cost,
    'total_costs', v_total_costs,
    'contract_value', v_contract_value,
    'monthly_fee', v_effective_monthly_fee,
    'revenue', CASE 
      WHEN v_contract_type = 'noleggio_finanziato' AND v_bank_received_amount > 0 AND v_group_fee_share IS NULL
      THEN v_bank_received_amount
      ELSE v_effective_monthly_fee * v_elapsed_months
    END,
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

-- 7. Create get_contract_group_analytics function
CREATE OR REPLACE FUNCTION public.get_contract_group_analytics(p_group_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result JSON;
  v_group RECORD;
  v_contracts JSON;
  v_total_intervention_cost NUMERIC := 0;
  v_total_ddt_cost NUMERIC := 0;
  v_total_machine_cost NUMERIC := 0;
  v_total_costs NUMERIC := 0;
  v_total_interventions INT := 0;
  v_contract_value NUMERIC;
  v_elapsed_months NUMERIC;
  v_duration_months NUMERIC;
  v_revenue NUMERIC;
  v_margin NUMERIC;
  v_margin_pct NUMERIC;
  v_fee_share_sum NUMERIC;
  v_projected_end_cost NUMERIC;
  v_projected_end_margin NUMERIC;
  v_monthly_costs JSON;
BEGIN
  -- Get group info
  SELECT * INTO v_group FROM contract_groups WHERE id = p_group_id;
  IF NOT FOUND THEN
    RETURN json_build_object('error', 'Group not found');
  END IF;

  -- Get per-contract analytics
  SELECT json_agg(row_to_json(ca)), 
         COALESCE(SUM((ca.analytics->>'total_intervention_cost')::NUMERIC), 0),
         COALESCE(SUM((ca.analytics->>'total_ddt_cost')::NUMERIC), 0),
         COALESCE(SUM((ca.analytics->>'total_machine_cost')::NUMERIC), 0),
         COALESCE(SUM((ca.analytics->>'total_costs')::NUMERIC), 0),
         COALESCE(SUM((ca.analytics->>'intervention_count')::INT), 0)
  INTO v_contracts, v_total_intervention_cost, v_total_ddt_cost, v_total_machine_cost, v_total_costs, v_total_interventions
  FROM (
    SELECT 
      c.id,
      c.contract_number,
      c.contract_type,
      c.status,
      c.group_fee_share,
      get_contract_cost_analytics(c.id) as analytics
    FROM contracts c
    WHERE c.contract_group_id = p_group_id
  ) ca;

  -- Calculate group-level metrics
  IF v_group.start_date IS NOT NULL THEN
    v_elapsed_months := GREATEST(EXTRACT(YEAR FROM AGE(CURRENT_DATE, v_group.start_date)) * 12 + EXTRACT(MONTH FROM AGE(CURRENT_DATE, v_group.start_date)), 1);
  ELSE
    v_elapsed_months := 1;
  END IF;

  v_duration_months := COALESCE(v_group.duration_months, 12);

  -- Revenue logic: finanziato uses bank_received_amount, otherwise monthly_fee * elapsed
  IF v_group.financing_type = 'finanziato' AND COALESCE(v_group.bank_received_amount, 0) > 0 THEN
    v_contract_value := v_group.bank_received_amount;
    v_revenue := v_group.bank_received_amount;
  ELSE
    v_contract_value := v_group.total_monthly_fee * GREATEST(v_duration_months, 1);
    v_revenue := v_group.total_monthly_fee * v_elapsed_months;
  END IF;

  v_margin := v_revenue - v_total_costs;
  v_margin_pct := CASE WHEN v_revenue > 0 THEN ROUND((v_margin / v_revenue) * 100, 1) ELSE 0 END;

  -- Fee share sum for validation
  SELECT COALESCE(SUM(group_fee_share), 0) INTO v_fee_share_sum
  FROM contracts WHERE contract_group_id = p_group_id;

  v_projected_end_cost := ROUND((v_total_costs / GREATEST(v_elapsed_months, 1)) * GREATEST(v_duration_months, 1), 2);
  v_projected_end_margin := ROUND(v_contract_value - v_projected_end_cost, 2);

  -- Aggregated monthly costs
  SELECT json_agg(row_to_json(m))
  INTO v_monthly_costs
  FROM (
    SELECT 
      TO_CHAR(month_start, 'YYYY-MM') as month,
      SUM(intervention_cost) as intervention_cost,
      SUM(ddt_cost) as ddt_cost
    FROM (
      SELECT 
        DATE_TRUNC('month', ic.created_at) as month_start,
        SUM(ic.total_cost) as intervention_cost,
        0 as ddt_cost
      FROM intervention_costs ic
      JOIN contracts c ON c.id = ic.contract_id
      WHERE c.contract_group_id = p_group_id
        AND ic.created_at > NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', ic.created_at)
      UNION ALL
      SELECT 
        DATE_TRUNC('month', d.document_date::timestamp) as month_start,
        0 as intervention_cost,
        SUM(d.amount) as ddt_cost
      FROM contract_ddt_costs d
      JOIN contracts c ON c.id = d.contract_id
      WHERE c.contract_group_id = p_group_id
        AND d.document_date::timestamp > NOW() - INTERVAL '12 months'
      GROUP BY DATE_TRUNC('month', d.document_date::timestamp)
    ) sub
    GROUP BY month_start
    ORDER BY month_start
  ) m;

  result := json_build_object(
    'group_id', v_group.id,
    'group_name', v_group.group_name,
    'total_monthly_fee', v_group.total_monthly_fee,
    'bank_received_amount', COALESCE(v_group.bank_received_amount, 0),
    'financing_type', v_group.financing_type,
    'duration_months', v_duration_months,
    'elapsed_months', v_elapsed_months,
    'contract_value', v_contract_value,
    'revenue', v_revenue,
    'total_intervention_cost', v_total_intervention_cost,
    'total_ddt_cost', v_total_ddt_cost,
    'total_machine_cost', v_total_machine_cost,
    'total_costs', v_total_costs,
    'total_interventions', v_total_interventions,
    'margin', v_margin,
    'margin_percent', v_margin_pct,
    'projected_end_cost', v_projected_end_cost,
    'projected_end_margin', v_projected_end_margin,
    'fee_share_sum', v_fee_share_sum,
    'fee_share_balanced', v_fee_share_sum = v_group.total_monthly_fee,
    'contracts', COALESCE(v_contracts, '[]'::json),
    'monthly_costs', COALESCE(v_monthly_costs, '[]'::json)
  );

  RETURN result;
END;
$$;


-- Add top_up column to contracts
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS top_up NUMERIC DEFAULT NULL;

-- Update the analytics function to include top_up as a cost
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
  v_total_top_up NUMERIC;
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

  SELECT 
    COALESCE(c.monthly_fee, 0),
    c.start_date,
    c.end_date,
    c.contract_type,
    COALESCE(c.bank_received_amount, 0),
    c.group_fee_share,
    COALESCE(c.top_up, 0),
    CASE 
      WHEN c.end_date IS NOT NULL AND c.start_date IS NOT NULL 
      THEN EXTRACT(YEAR FROM AGE(c.end_date, c.start_date)) * 12 + EXTRACT(MONTH FROM AGE(c.end_date, c.start_date))
      ELSE 12 
    END
  INTO v_monthly_fee, v_start_date, v_end_date, v_contract_type, v_bank_received_amount, v_group_fee_share, v_total_top_up, v_duration_months
  FROM contracts c
  WHERE c.id = p_contract_id;

  v_total_costs := v_total_intervention + v_total_ddt + v_total_machine_cost + v_total_top_up;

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
      GROUP BY DATE_TRUNC('month', ic.created_at)
    ) mo
    ORDER BY mo.month_start
  ) m;

  result := json_build_object(
    'intervention_count', v_intervention_count,
    'total_technician_cost', ROUND(v_total_technician, 2),
    'total_travel_time_cost', ROUND(v_total_travel_time_cost, 2),
    'total_vehicle_cost', ROUND(v_total_vehicle, 2),
    'total_equipment_cost', ROUND(v_total_equipment, 2),
    'total_other_costs', ROUND(v_total_other, 2),
    'total_intervention_cost', ROUND(v_total_intervention, 2),
    'total_ddt_cost', ROUND(v_total_ddt, 2),
    'total_machine_cost', ROUND(v_total_machine_cost, 2),
    'total_top_up', ROUND(v_total_top_up, 2),
    'total_costs', ROUND(v_total_costs, 2),
    'contract_value', ROUND(v_contract_value, 2),
    'monthly_fee', ROUND(v_effective_monthly_fee, 2),
    'revenue', ROUND(CASE 
      WHEN v_contract_type = 'noleggio_finanziato' AND v_bank_received_amount > 0 AND v_group_fee_share IS NULL
      THEN v_bank_received_amount
      ELSE v_effective_monthly_fee * v_elapsed_months
    END, 2),
    'margin', ROUND(v_margin, 2),
    'margin_percent', v_margin_pct,
    'elapsed_months', v_elapsed_months,
    'duration_months', v_duration_months,
    'avg_cost_per_intervention', ROUND(v_avg_cost_per_intervention, 2),
    'avg_interventions_per_month', ROUND(v_avg_interventions_per_month, 1),
    'projected_annual_cost', ROUND(v_projected_annual_cost, 2),
    'projected_end_cost', ROUND((v_total_costs / GREATEST(v_elapsed_months, 1)) * GREATEST(v_duration_months, 1), 2),
    'projected_end_margin', ROUND(v_contract_value - (v_total_costs / GREATEST(v_elapsed_months, 1)) * GREATEST(v_duration_months, 1), 2),
    'monthly_costs', v_monthly_costs
  );

  RETURN result;
END;
$$;

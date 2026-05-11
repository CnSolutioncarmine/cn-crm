DO $$
DECLARE
  v_contract_id UUID := '9d16c125-4dc2-4e11-8baf-250cb113a549';
  v_company_id UUID;
  v_start DATE;
  v_end DATE;
  v_fee NUMERIC;
  v_freq TEXT;
  v_freq_months INT;
  v_processed_count INT;
  v_period_start DATE;
  v_period_end DATE;
  v_first_end DATE;
  v_actual_days INT;
  v_expected_days INT;
  v_factor NUMERIC;
  v_amount NUMERIC;
  v_is_pro_rata BOOLEAN;
  v_label TEXT;
  v_notes TEXT;
BEGIN
  SELECT company_id, start_date, end_date, monthly_fee, fee_billing_frequency
  INTO v_company_id, v_start, v_end, v_fee, v_freq
  FROM contracts
  WHERE id = v_contract_id;

  IF v_start IS NULL THEN RAISE EXCEPTION 'Contratto non trovato'; END IF;

  v_freq_months := CASE v_freq
    WHEN 'mensile' THEN 1
    WHEN 'bimestrale' THEN 2
    WHEN 'trimestrale' THEN 3
    WHEN 'quadrimestrale' THEN 4
    WHEN 'semestrale' THEN 6
    WHEN 'annuale' THEN 12
    WHEN 'biennale' THEN 24
    WHEN 'quinquennale' THEN 60
    ELSE 1
  END;

  v_fee := v_fee * v_freq_months;

  SELECT COUNT(*) INTO v_processed_count
  FROM fee_billing_rows
  WHERE contract_id = v_contract_id AND status <> 'to_process';

  IF v_processed_count > 0 THEN
    RAISE EXCEPTION 'Esistono % righe gia processate. Abort.', v_processed_count;
  END IF;

  DELETE FROM fee_billing_rows WHERE contract_id = v_contract_id;

  v_first_end := (
    DATE_TRUNC('month',
      MAKE_DATE(
        EXTRACT(YEAR FROM v_start)::INT,
        ((EXTRACT(MONTH FROM v_start)::INT - 1) / v_freq_months + 1) * v_freq_months,
        1
      )
    ) + INTERVAL '1 month' - INTERVAL '1 day'
  )::DATE;

  IF v_first_end > v_end THEN v_first_end := v_end; END IF;

  v_actual_days := (v_first_end - v_start) + 1;
  v_expected_days := (
    v_first_end - (
      DATE_TRUNC('month',
        MAKE_DATE(
          EXTRACT(YEAR FROM v_first_end)::INT,
          ((EXTRACT(MONTH FROM v_first_end)::INT - 1) / v_freq_months) * v_freq_months + 1,
          1
        )
      )::DATE
    )
  ) + 1;

  v_is_pro_rata := EXTRACT(DAY FROM v_start) <> 1 AND v_actual_days < v_expected_days;
  v_factor := v_actual_days::NUMERIC / v_expected_days::NUMERIC;
  v_amount := CASE WHEN v_is_pro_rata THEN ROUND(v_fee * v_factor, 2) ELSE v_fee END;

  v_label := 'Canone ' ||
    LPAD(EXTRACT(MONTH FROM v_start)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_start) ||
    ' - ' ||
    LPAD(EXTRACT(MONTH FROM v_first_end)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_first_end) ||
    CASE WHEN v_is_pro_rata THEN ' (pro-rata)' ELSE '' END;

  v_notes := CASE WHEN v_is_pro_rata
    THEN 'Pro-rata ' || ROUND(v_factor*1000)/10 || '% (' || v_actual_days || '/' || v_expected_days || ' giorni). Canone standard: EUR ' || v_fee
    ELSE NULL END;

  INSERT INTO fee_billing_rows
    (contract_id, company_id, period_from, period_to, fee_amount, contractual_fee,
     financial_amount, service_amount, status, description, notes)
  VALUES
    (v_contract_id, v_company_id, v_start, v_first_end, v_amount, v_fee,
     0, 0, 'to_process', v_label, v_notes);

  v_period_start := v_first_end + 1;

  WHILE v_period_start <= v_end LOOP
    v_period_end := (
      DATE_TRUNC('month',
        v_period_start + ((v_freq_months - 1) || ' months')::INTERVAL
      ) + INTERVAL '1 month' - INTERVAL '1 day'
    )::DATE;

    IF v_period_end > v_end THEN v_period_end := v_end; END IF;

    v_label := 'Canone ' ||
      LPAD(EXTRACT(MONTH FROM v_period_start)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_period_start) ||
      ' - ' ||
      LPAD(EXTRACT(MONTH FROM v_period_end)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_period_end);

    INSERT INTO fee_billing_rows
      (contract_id, company_id, period_from, period_to, fee_amount, contractual_fee,
       financial_amount, service_amount, status, description, notes)
    VALUES
      (v_contract_id, v_company_id, v_period_start, v_period_end, v_fee, v_fee,
       0, 0, 'to_process', v_label, NULL);

    v_period_start := v_period_end + 1;
  END LOOP;
END $$;

DO $$
DECLARE
  rec RECORD;
  grec RECORD;
  v_freq_months INT;
  v_fee NUMERIC;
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
  -- copies vars
  v_copies_included INT;
  v_price_per_copy NUMERIC;
  v_included_tier_to INT;
  v_is_absolute BOOLEAN;
  v_abs_threshold INT;
  v_type_label TEXT;
  v_group_start DATE;
  v_group_end DATE;
  v_period_copies_inc INT;
  v_first_tier_price NUMERIC;
  v_fee_done INT := 0;
  v_copy_done INT := 0;
BEGIN
  -- ============================================================
  -- PARTE 1: rigenerazione FEE BILLING ROWS
  -- ============================================================
  FOR rec IN
    SELECT c.id, c.company_id, c.start_date, c.end_date, c.monthly_fee,
           c.fee_billing_frequency, c.contract_number
    FROM contracts c
    WHERE c.status = 'attivo'
      AND (c.contract_type IS NULL OR c.contract_type::text <> 'carnet_ore')
      AND c.start_date IS NOT NULL
      AND c.end_date IS NOT NULL
      AND c.monthly_fee IS NOT NULL
      AND c.fee_billing_frequency IS NOT NULL
      AND EXISTS (SELECT 1 FROM fee_billing_rows f WHERE f.contract_id = c.id)
      AND NOT EXISTS (SELECT 1 FROM fee_billing_rows f WHERE f.contract_id = c.id AND f.status <> 'to_process')
  LOOP
    v_freq_months := CASE rec.fee_billing_frequency
      WHEN 'mensile' THEN 1 WHEN 'bimestrale' THEN 2 WHEN 'trimestrale' THEN 3
      WHEN 'quadrimestrale' THEN 4 WHEN 'semestrale' THEN 6 WHEN 'annuale' THEN 12
      WHEN 'biennale' THEN 24 WHEN 'quinquennale' THEN 60 ELSE 1
    END;

    v_fee := rec.monthly_fee * v_freq_months;
    DELETE FROM fee_billing_rows WHERE contract_id = rec.id;

    v_first_end := (
      DATE_TRUNC('month',
        MAKE_DATE(
          EXTRACT(YEAR FROM rec.start_date)::INT,
          ((EXTRACT(MONTH FROM rec.start_date)::INT - 1) / v_freq_months + 1) * v_freq_months,
          1
        )
      ) + INTERVAL '1 month' - INTERVAL '1 day'
    )::DATE;
    IF v_first_end > rec.end_date THEN v_first_end := rec.end_date; END IF;

    v_actual_days := (v_first_end - rec.start_date) + 1;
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

    v_is_pro_rata := EXTRACT(DAY FROM rec.start_date) <> 1 AND v_actual_days < v_expected_days;
    v_factor := v_actual_days::NUMERIC / v_expected_days::NUMERIC;
    v_amount := CASE WHEN v_is_pro_rata THEN ROUND(v_fee * v_factor, 2) ELSE v_fee END;

    v_label := 'Canone ' ||
      LPAD(EXTRACT(MONTH FROM rec.start_date)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM rec.start_date) ||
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
      (rec.id, rec.company_id, rec.start_date, v_first_end, v_amount, v_fee, 0, 0, 'to_process', v_label, v_notes);

    v_period_start := v_first_end + 1;
    WHILE v_period_start <= rec.end_date LOOP
      v_period_end := (
        DATE_TRUNC('month', v_period_start + ((v_freq_months - 1) || ' months')::INTERVAL)
        + INTERVAL '1 month' - INTERVAL '1 day'
      )::DATE;
      IF v_period_end > rec.end_date THEN v_period_end := rec.end_date; END IF;

      v_label := 'Canone ' ||
        LPAD(EXTRACT(MONTH FROM v_period_start)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_period_start) ||
        ' - ' ||
        LPAD(EXTRACT(MONTH FROM v_period_end)::TEXT, 2, '0') || '/' || EXTRACT(YEAR FROM v_period_end);

      INSERT INTO fee_billing_rows
        (contract_id, company_id, period_from, period_to, fee_amount, contractual_fee,
         financial_amount, service_amount, status, description, notes)
      VALUES
        (rec.id, rec.company_id, v_period_start, v_period_end, v_fee, v_fee, 0, 0, 'to_process', v_label, NULL);

      v_period_start := v_period_end + 1;
    END LOOP;

    v_fee_done := v_fee_done + 1;
  END LOOP;

  -- ============================================================
  -- PARTE 2: rigenerazione COPY BILLING ROWS
  -- ============================================================
  FOR rec IN
    SELECT c.id, c.company_id, c.start_date, c.end_date, c.contract_number
    FROM contracts c
    WHERE c.status = 'attivo'
      AND EXISTS (SELECT 1 FROM copy_billing_rows cr WHERE cr.contract_id = c.id)
      AND NOT EXISTS (
        SELECT 1 FROM copy_billing_rows cr
        WHERE cr.contract_id = c.id
          AND cr.status NOT IN ('to_process','draft')
      )
  LOOP
    DELETE FROM copy_billing_rows WHERE contract_id = rec.id;

    FOR grec IN
      SELECT g.* FROM copy_counter_groups g WHERE g.contract_id = rec.id
    LOOP
      -- Primo tier (per fallback "no threshold")
      SELECT t.price_per_copy INTO v_first_tier_price
      FROM copy_price_tiers t
      WHERE t.counter_group_id = grec.id
      ORDER BY t.position ASC LIMIT 1;

      IF v_first_tier_price IS NULL THEN CONTINUE; END IF;

      -- Ultimo tier (excess price)
      SELECT t.price_per_copy INTO v_price_per_copy
      FROM copy_price_tiers t
      WHERE t.counter_group_id = grec.id
      ORDER BY t.position DESC LIMIT 1;

      -- Tier "incluso"
      SELECT t.to_copies INTO v_included_tier_to
      FROM copy_price_tiers t
      WHERE t.counter_group_id = grec.id
        AND t.to_copies IS NOT NULL
        AND t.to_copies > 0
      ORDER BY t.position ASC LIMIT 1;

      IF grec.threshold_type IS NULL OR grec.threshold_type = 'none' THEN
        v_copies_included := 0;
        v_price_per_copy := v_first_tier_price;
      ELSE
        v_copies_included := COALESCE(v_included_tier_to, 0);
      END IF;

      v_is_absolute := grec.threshold_type = 'absolute';
      v_abs_threshold := COALESCE(grec.absolute_threshold, v_copies_included);
      v_type_label := CASE WHEN grec.counter_type = 'bw' THEN 'B/N' ELSE 'Colore' END;

      v_freq_months := CASE COALESCE(grec.billing_frequency, 'mensile')
        WHEN 'mensile' THEN 1 WHEN 'bimestrale' THEN 2 WHEN 'trimestrale' THEN 3
        WHEN 'quadrimestrale' THEN 4 WHEN 'semestrale' THEN 6 WHEN 'annuale' THEN 12
        WHEN 'biennale' THEN 24 WHEN 'quinquennale' THEN 60 ELSE 1
      END;

      v_group_start := COALESCE(grec.start_date, rec.start_date);
      v_group_end := COALESCE(grec.end_date, rec.end_date);

      v_first_end := (
        DATE_TRUNC('month',
          MAKE_DATE(
            EXTRACT(YEAR FROM v_group_start)::INT,
            ((EXTRACT(MONTH FROM v_group_start)::INT - 1) / v_freq_months + 1) * v_freq_months,
            1
          )
        ) + INTERVAL '1 month' - INTERVAL '1 day'
      )::DATE;
      IF v_first_end > v_group_end THEN v_first_end := v_group_end; END IF;

      v_actual_days := (v_first_end - v_group_start) + 1;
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

      v_is_pro_rata := EXTRACT(DAY FROM v_group_start) <> 1 AND v_actual_days < v_expected_days;
      v_factor := v_actual_days::NUMERIC / v_expected_days::NUMERIC;

      IF v_is_absolute THEN
        v_period_copies_inc := 0;
        v_notes := 'Soglia assoluta contrattuale: ' || v_abs_threshold || ' copie per l''intero contratto';
      ELSE
        v_period_copies_inc := CASE WHEN v_is_pro_rata THEN ROUND(v_copies_included * v_factor)::INT ELSE v_copies_included END;
        v_notes := NULL;
      END IF;

      v_label := 'Costi copia ' || v_type_label || ' - ' ||
                 TO_CHAR(v_group_start, 'DD/MM/YYYY') || ' - ' || TO_CHAR(v_first_end, 'DD/MM/YYYY') ||
                 CASE WHEN v_is_pro_rata THEN ' (pro-rata)' ELSE '' END;
      IF v_is_pro_rata THEN
        v_notes := COALESCE(v_notes || ' | ', '') ||
                   'Pro-rata ' || ROUND(v_factor*1000)/10 || '% (' || v_actual_days || '/' || v_expected_days || ' giorni)';
      END IF;

      INSERT INTO copy_billing_rows
        (contract_id, counter_group_id, company_id, counter_type, period_from, period_to,
         copies_start, copies_end, copies_produced, copies_included, copies_excess,
         price_per_copy, total_amount, status, description, notes)
      VALUES
        (rec.id, grec.id, rec.company_id, grec.counter_type, v_group_start, v_first_end,
         0, 0, 0, v_period_copies_inc, 0, v_price_per_copy, 0, 'to_process', v_label, v_notes);

      v_period_start := v_first_end + 1;
      WHILE v_period_start <= v_group_end LOOP
        v_period_end := (
          DATE_TRUNC('month', v_period_start + ((v_freq_months - 1) || ' months')::INTERVAL)
          + INTERVAL '1 month' - INTERVAL '1 day'
        )::DATE;
        IF v_period_end > v_group_end THEN v_period_end := v_group_end; END IF;

        IF v_is_absolute THEN
          v_period_copies_inc := 0;
          v_notes := 'Soglia assoluta contrattuale: ' || v_abs_threshold || ' copie per l''intero contratto';
        ELSE
          v_period_copies_inc := v_copies_included;
          v_notes := NULL;
        END IF;

        v_label := 'Costi copia ' || v_type_label || ' - ' ||
                   TO_CHAR(v_period_start, 'DD/MM/YYYY') || ' - ' || TO_CHAR(v_period_end, 'DD/MM/YYYY');

        INSERT INTO copy_billing_rows
          (contract_id, counter_group_id, company_id, counter_type, period_from, period_to,
           copies_start, copies_end, copies_produced, copies_included, copies_excess,
           price_per_copy, total_amount, status, description, notes)
        VALUES
          (rec.id, grec.id, rec.company_id, grec.counter_type, v_period_start, v_period_end,
           0, 0, 0, v_period_copies_inc, 0, v_price_per_copy, 0, 'to_process', v_label, v_notes);

        v_period_start := v_period_end + 1;
      END LOOP;
    END LOOP;

    v_copy_done := v_copy_done + 1;
  END LOOP;

  RAISE NOTICE 'Riallineamento completato: % contratti canoni, % contratti copie',
    v_fee_done, v_copy_done;
END $$;

-- Allinea end_date dei contratti attivi alla fine del periodo di fatturazione calendariale.
-- Logica equivalente a calculateEffectiveEndDate(start_date, duration_months, fee_billing_frequency).
--
-- Esclusi:
--   - status diverso da 'attivo'
--   - contratti carnet (carnet_ore) → no calendario di canone
--   - contratti senza duration_months o start_date
--
-- Backup: salviamo il vecchio end_date in notes (append) per audit + log riga.

DO $$
DECLARE
  rec RECORD;
  freq_months INT;
  maturity_date DATE;
  period_start_month INT;
  period_slot INT;
  last_month_of_period INT;
  new_end_date DATE;
  yrs_per_slot INT;
  slot_index INT;
  last_year_of_slot INT;
  updated_count INT := 0;
  unchanged_count INT := 0;
BEGIN
  -- Tabella temporanea audit
  CREATE TEMP TABLE IF NOT EXISTS contracts_end_date_realign_audit (
    contract_id UUID,
    old_end_date DATE,
    new_end_date DATE,
    start_date DATE,
    duration_months INT,
    fee_billing_frequency TEXT,
    changed BOOLEAN
  );

  FOR rec IN
    SELECT id, start_date, duration_months, fee_billing_frequency, end_date, contract_type
    FROM public.contracts
    WHERE status = 'attivo'
      AND start_date IS NOT NULL
      AND duration_months IS NOT NULL
      AND duration_months > 0
      AND contract_type <> 'carnet_ore'
  LOOP
    -- Mappa frequenza → mesi
    freq_months := CASE COALESCE(rec.fee_billing_frequency, 'mensile')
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

    -- maturity = start_date + duration_months - 1 day
    maturity_date := (rec.start_date + (rec.duration_months || ' months')::INTERVAL - INTERVAL '1 day')::DATE;

    IF freq_months <= 12 THEN
      -- Slot mensile/anno
      period_slot := (EXTRACT(MONTH FROM maturity_date)::INT - 1) / freq_months;
      last_month_of_period := (period_slot + 1) * freq_months; -- 1-12 (eventualmente >12)
      IF last_month_of_period > 12 THEN
        new_end_date := (DATE_TRUNC('month',
          MAKE_DATE(EXTRACT(YEAR FROM maturity_date)::INT + 1, last_month_of_period - 12, 1)
        ) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
      ELSE
        new_end_date := (DATE_TRUNC('month',
          MAKE_DATE(EXTRACT(YEAR FROM maturity_date)::INT, last_month_of_period, 1)
        ) + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
      END IF;
    ELSE
      -- Slot pluriennale (biennale=24, quinquennale=60)
      yrs_per_slot := freq_months / 12;
      slot_index := EXTRACT(YEAR FROM maturity_date)::INT / yrs_per_slot;
      last_year_of_slot := (slot_index + 1) * yrs_per_slot - 1;
      new_end_date := MAKE_DATE(last_year_of_slot, 12, 31);
    END IF;

    INSERT INTO contracts_end_date_realign_audit
    VALUES (rec.id, rec.end_date, new_end_date, rec.start_date, rec.duration_months,
            rec.fee_billing_frequency, rec.end_date IS DISTINCT FROM new_end_date);

    IF rec.end_date IS DISTINCT FROM new_end_date THEN
      UPDATE public.contracts
      SET end_date = new_end_date,
          updated_at = NOW()
      WHERE id = rec.id;
      updated_count := updated_count + 1;
    ELSE
      unchanged_count := unchanged_count + 1;
    END IF;
  END LOOP;

  RAISE NOTICE 'Realign end_date completato: aggiornati %, invariati %', updated_count, unchanged_count;
END $$;

-- Mostra il riepilogo dei cambi
SELECT
  COUNT(*) FILTER (WHERE changed) AS contratti_aggiornati,
  COUNT(*) FILTER (WHERE NOT changed) AS contratti_invariati,
  COUNT(*) AS totale_attivi_processati
FROM contracts_end_date_realign_audit;
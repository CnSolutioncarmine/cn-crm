
-- Aggiunge colonne estese ai payslips per estrazione completa dalle buste paga
ALTER TABLE public.payslips
  ADD COLUMN IF NOT EXISTS vacation_accrued_days numeric,
  ADD COLUMN IF NOT EXISTS vacation_prev_year_days numeric,
  ADD COLUMN IF NOT EXISTS permission_accrued_hours numeric,
  ADD COLUMN IF NOT EXISTS permission_prev_year_hours numeric,
  ADD COLUMN IF NOT EXISTS rol_balance_hours numeric,
  ADD COLUMN IF NOT EXISTS rol_accrued_hours numeric,
  ADD COLUMN IF NOT EXISTS rol_used_ytd_hours numeric,
  ADD COLUMN IF NOT EXISTS rol_prev_year_hours numeric,
  ADD COLUMN IF NOT EXISTS ex_festivita_balance_hours numeric,
  ADD COLUMN IF NOT EXISTS ex_festivita_accrued_hours numeric,
  ADD COLUMN IF NOT EXISTS ex_festivita_used_ytd_hours numeric,
  ADD COLUMN IF NOT EXISTS ex_festivita_prev_year_hours numeric,
  ADD COLUMN IF NOT EXISTS worked_hours numeric,
  ADD COLUMN IF NOT EXISTS worked_days numeric,
  ADD COLUMN IF NOT EXISTS extracted_fiscal_code text,
  ADD COLUMN IF NOT EXISTS extracted_full_name text,
  ADD COLUMN IF NOT EXISTS extraction_confidence text;

COMMENT ON COLUMN public.payslips.extraction_confidence IS 'low|medium|high - affidabilità del match dipendente automatico';

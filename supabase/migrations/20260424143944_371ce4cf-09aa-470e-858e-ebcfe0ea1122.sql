ALTER TABLE public.payslips
  ADD COLUMN IF NOT EXISTS vacation_balance_days numeric,
  ADD COLUMN IF NOT EXISTS vacation_used_ytd_days numeric,
  ADD COLUMN IF NOT EXISTS permission_balance_hours numeric,
  ADD COLUMN IF NOT EXISTS permission_used_ytd_hours numeric,
  ADD COLUMN IF NOT EXISTS balances_extracted_at timestamp with time zone;
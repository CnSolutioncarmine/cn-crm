-- Add 'to_process' status to copy_billing_rows
ALTER TABLE public.copy_billing_rows DROP CONSTRAINT IF EXISTS copy_billing_rows_status_check;
ALTER TABLE public.copy_billing_rows ADD CONSTRAINT copy_billing_rows_status_check 
  CHECK (status IN ('to_process', 'draft', 'invoiced', 'cancelled'));

-- Add 'to_process' status to fee_billing_rows
ALTER TABLE public.fee_billing_rows DROP CONSTRAINT IF EXISTS fee_billing_rows_status_check;
ALTER TABLE public.fee_billing_rows ADD CONSTRAINT fee_billing_rows_status_check 
  CHECK (status IN ('to_process', 'draft', 'invoiced', 'cancelled'));

-- Fix contract NOL00002/26 - Update early_termination_penalty
UPDATE public.contracts 
SET early_termination_penalty = 25.00 * 60
WHERE contract_number = 'NOL00002/26';

-- Update fee_billing_rows status from draft to to_process for NOL00002/26
UPDATE public.fee_billing_rows 
SET status = 'to_process'
WHERE contract_id = (SELECT id FROM public.contracts WHERE contract_number = 'NOL00002/26')
  AND status = 'draft';

-- Delete incorrect copy_billing_rows for NOL00002/26 (will regenerate with correct values)
DELETE FROM public.copy_billing_rows 
WHERE contract_id = (SELECT id FROM public.contracts WHERE contract_number = 'NOL00002/26');

-- Get contract id for NOL00002/26
WITH contract_data AS (
  SELECT id, company_id, start_date, end_date, extra_copy_cost_bw 
  FROM public.contracts 
  WHERE contract_number = 'NOL00002/26'
)
-- Insert correct copy_billing_rows for NOL00002/26 with proper copies_included (3000 = 1000 monthly * 3 quarterly)
INSERT INTO public.copy_billing_rows (
  contract_id, company_id, period_from, period_to, counter_type,
  copies_included, copies_produced, copies_excess, price_per_copy, total_amount, status, description
)
SELECT 
  cd.id,
  cd.company_id,
  period_start::date,
  (period_start + INTERVAL '3 months' - INTERVAL '1 day')::date,
  'bw',
  3000, -- 1000 monthly * 3 for quarterly
  0,
  0,
  cd.extra_copy_cost_bw,
  0,
  'to_process',
  'Costi copia B/N - Trimestre'
FROM contract_data cd
CROSS JOIN generate_series(
  cd.start_date,
  cd.end_date - INTERVAL '1 day',
  INTERVAL '3 months'
) AS period_start;

-- Create counter group for NOL00002/26 if not exists
INSERT INTO public.copy_counter_groups (
  contract_id, company_id, name, counter_type, billing_frequency, start_date, end_date
)
SELECT 
  c.id,
  c.company_id,
  'Gruppo B/N',
  'bw',
  'trimestrale',
  c.start_date,
  c.end_date
FROM public.contracts c
WHERE c.contract_number = 'NOL00002/26'
AND NOT EXISTS (
  SELECT 1 FROM public.copy_counter_groups cg 
  WHERE cg.contract_id = c.id AND cg.counter_type = 'bw'
);

-- Create price tiers for the counter group
INSERT INTO public.copy_price_tiers (counter_group_id, from_copies, to_copies, price_per_copy)
SELECT 
  cg.id,
  0,
  3000,
  0.00
FROM public.copy_counter_groups cg
JOIN public.contracts c ON c.id = cg.contract_id
WHERE c.contract_number = 'NOL00002/26' AND cg.counter_type = 'bw'
AND NOT EXISTS (
  SELECT 1 FROM public.copy_price_tiers cpt WHERE cpt.counter_group_id = cg.id
);

INSERT INTO public.copy_price_tiers (counter_group_id, from_copies, to_copies, price_per_copy)
SELECT 
  cg.id,
  3001,
  999999,
  c.extra_copy_cost_bw
FROM public.copy_counter_groups cg
JOIN public.contracts c ON c.id = cg.contract_id
WHERE c.contract_number = 'NOL00002/26' AND cg.counter_type = 'bw'
AND (SELECT COUNT(*) FROM public.copy_price_tiers cpt WHERE cpt.counter_group_id = cg.id) = 1;
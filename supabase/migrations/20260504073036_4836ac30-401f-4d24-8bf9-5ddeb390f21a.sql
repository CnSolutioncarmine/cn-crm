-- Audit trail per validazioni di fatturazione
CREATE TABLE public.billing_validation_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID NOT NULL,
  contract_id UUID NOT NULL,
  copy_billing_row_id UUID,
  counter_group_id UUID,
  period_from DATE NOT NULL,
  period_to DATE NOT NULL,
  counter_type TEXT,
  expected_copies INTEGER,
  actual_copies INTEGER,
  diff INTEGER,
  status TEXT NOT NULL,
  machine_details JSONB,
  messages TEXT[],
  source TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'auto_generate' | 'recalc' | 'estimate'
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bvs_contract ON public.billing_validation_snapshots(contract_id, created_at DESC);
CREATE INDEX idx_bvs_company ON public.billing_validation_snapshots(company_id, created_at DESC);
CREATE INDEX idx_bvs_status ON public.billing_validation_snapshots(status);

ALTER TABLE public.billing_validation_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company users can read snapshots"
ON public.billing_validation_snapshots
FOR SELECT
USING (public.user_belongs_to_company(company_id));

CREATE POLICY "Company users can insert snapshots"
ON public.billing_validation_snapshots
FOR INSERT
WITH CHECK (public.user_belongs_to_company(company_id));

-- Flag company per abilitare la generazione automatica delle bozze fattura
ALTER TABLE public.companies
ADD COLUMN IF NOT EXISTS auto_billing_enabled BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.companies
ADD COLUMN IF NOT EXISTS auto_billing_notify_email TEXT;
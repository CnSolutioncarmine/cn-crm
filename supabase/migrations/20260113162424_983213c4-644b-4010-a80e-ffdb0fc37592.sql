-- Create copy_billing_rows table for copy cost billing
CREATE TABLE public.copy_billing_rows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  counter_group_id UUID REFERENCES public.copy_counter_groups(id) ON DELETE SET NULL,
  company_id UUID REFERENCES public.companies(id),
  counter_type TEXT NOT NULL DEFAULT 'bw', -- 'bw' or 'color'
  period_from DATE NOT NULL,
  period_to DATE NOT NULL,
  issue_date DATE,
  copies_start INTEGER DEFAULT 0,
  copies_end INTEGER DEFAULT 0,
  copies_produced INTEGER DEFAULT 0,
  copies_included INTEGER DEFAULT 0,
  copies_excess INTEGER DEFAULT 0,
  price_per_copy NUMERIC(10,6) DEFAULT 0,
  total_amount NUMERIC(12,2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'invoiced', 'cancelled'
  description TEXT,
  notes TEXT,
  -- Invoice reference
  invoice_number TEXT,
  invoice_series TEXT,
  invoice_date DATE,
  doc_type TEXT,
  -- Accounting fields
  article_code TEXT,
  article_position INTEGER,
  article_description TEXT,
  unit_of_measure TEXT,
  counterpart TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.copy_billing_rows ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view copy billing rows for their company"
  ON public.copy_billing_rows
  FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert copy billing rows for their company"
  ON public.copy_billing_rows
  FOR INSERT
  WITH CHECK (
    company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update copy billing rows for their company"
  ON public.copy_billing_rows
  FOR UPDATE
  USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete copy billing rows for their company"
  ON public.copy_billing_rows
  FOR DELETE
  USING (
    company_id IN (
      SELECT company_id FROM public.company_memberships 
      WHERE user_id = auth.uid()
    )
  );

-- Indexes
CREATE INDEX idx_copy_billing_rows_contract ON public.copy_billing_rows(contract_id);
CREATE INDEX idx_copy_billing_rows_counter_group ON public.copy_billing_rows(counter_group_id);
CREATE INDEX idx_copy_billing_rows_period ON public.copy_billing_rows(period_from, period_to);
CREATE INDEX idx_copy_billing_rows_status ON public.copy_billing_rows(status);

-- Trigger for updated_at
CREATE TRIGGER update_copy_billing_rows_updated_at
  BEFORE UPDATE ON public.copy_billing_rows
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
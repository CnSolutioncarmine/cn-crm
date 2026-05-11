-- Create cash_flow_entries table for tracking income, expenses, and forecasts
CREATE TABLE public.cash_flow_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('income', 'expense', 'forecast')),
  category TEXT NOT NULL,
  description TEXT,
  amount NUMERIC(12,2) NOT NULL,
  entry_date DATE NOT NULL,
  is_recurring BOOLEAN DEFAULT false,
  recurring_period TEXT CHECK (recurring_period IS NULL OR recurring_period IN ('monthly', 'quarterly', 'yearly')),
  source_type TEXT CHECK (source_type IS NULL OR source_type IN ('contract', 'invoice', 'expense', 'manual')),
  source_id UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.cash_flow_entries ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view cash flow entries for their companies"
ON public.cash_flow_entries
FOR SELECT
USING (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_admin(auth.uid())
);

CREATE POLICY "Users can insert cash flow entries for their companies"
ON public.cash_flow_entries
FOR INSERT
WITH CHECK (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_admin(auth.uid())
);

CREATE POLICY "Users can update cash flow entries for their companies"
ON public.cash_flow_entries
FOR UPDATE
USING (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_admin(auth.uid())
);

CREATE POLICY "Users can delete cash flow entries for their companies"
ON public.cash_flow_entries
FOR DELETE
USING (
  company_id IN (SELECT public.get_user_companies(auth.uid()))
  OR public.is_admin(auth.uid())
);

-- Create trigger for updated_at
CREATE TRIGGER update_cash_flow_entries_updated_at
BEFORE UPDATE ON public.cash_flow_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_cash_flow_entries_company_id ON public.cash_flow_entries(company_id);
CREATE INDEX idx_cash_flow_entries_entry_date ON public.cash_flow_entries(entry_date);
CREATE INDEX idx_cash_flow_entries_entry_type ON public.cash_flow_entries(entry_type);
CREATE INDEX idx_cash_flow_entries_source ON public.cash_flow_entries(source_type, source_id);
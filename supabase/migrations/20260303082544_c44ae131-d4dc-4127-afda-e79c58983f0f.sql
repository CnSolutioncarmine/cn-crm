
-- Create machine_accessories table
CREATE TABLE public.machine_accessories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_id UUID NOT NULL REFERENCES public.machines(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  description TEXT,
  code TEXT,
  brand TEXT,
  serial_number TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  purchase_cost NUMERIC(12,2),
  installation_date DATE,
  status TEXT NOT NULL DEFAULT 'attivo',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookup by machine
CREATE INDEX idx_machine_accessories_machine_id ON public.machine_accessories(machine_id);
CREATE INDEX idx_machine_accessories_company_id ON public.machine_accessories(company_id);

-- Enable RLS
ALTER TABLE public.machine_accessories ENABLE ROW LEVEL SECURITY;

-- RLS policies (same pattern as machines table)
CREATE POLICY "Users can view accessories of their company"
ON public.machine_accessories FOR SELECT
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert accessories for their company"
ON public.machine_accessories FOR INSERT
TO authenticated
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update accessories of their company"
ON public.machine_accessories FOR UPDATE
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can delete accessories of their company"
ON public.machine_accessories FOR DELETE
TO authenticated
USING (public.user_belongs_to_company(auth.uid(), company_id));

-- Trigger for updated_at
CREATE TRIGGER update_machine_accessories_updated_at
BEFORE UPDATE ON public.machine_accessories
FOR EACH ROW
EXECUTE FUNCTION public.update_remote_agents_updated_at();

-- Add client tier for priority calculation
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS client_tier TEXT DEFAULT 'standard' CHECK (client_tier IN ('basic', 'standard', 'premium', 'enterprise')),
ADD COLUMN IF NOT EXISTS sla_multiplier NUMERIC(3,2) DEFAULT 1.0;

-- Add ticket context fields
ALTER TABLE public.tickets
ADD COLUMN IF NOT EXISTS suggested_cause TEXT,
ADD COLUMN IF NOT EXISTS suggested_solution TEXT,
ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC(3,2),
ADD COLUMN IF NOT EXISTS calculated_priority TEXT,
ADD COLUMN IF NOT EXISTS priority_factors JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS linked_articles UUID[],
ADD COLUMN IF NOT EXISTS similar_tickets UUID[];

-- Create table for ticket checklist items
CREATE TABLE IF NOT EXISTS public.ticket_checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  item_order INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  is_completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  completed_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create table for ticket materials/parts used
CREATE TABLE IF NOT EXISTS public.ticket_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  material_name TEXT NOT NULL,
  material_code TEXT,
  quantity INTEGER DEFAULT 1,
  unit_cost NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) GENERATED ALWAYS AS (quantity * unit_cost) STORED,
  from_stock BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create table for ticket labor tracking
CREATE TABLE IF NOT EXISTS public.ticket_labor (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  company_id UUID REFERENCES public.companies(id),
  employee_id UUID REFERENCES public.employees(id),
  labor_type TEXT DEFAULT 'intervention' CHECK (labor_type IN ('travel', 'intervention', 'remote', 'waiting')),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  duration_minutes INTEGER,
  hourly_rate NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create table for structured closure
CREATE TABLE IF NOT EXISTS public.ticket_closure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE UNIQUE,
  company_id UUID REFERENCES public.companies(id),
  resolution_type TEXT NOT NULL CHECK (resolution_type IN ('fixed', 'replaced_part', 'replaced_machine', 'not_reproducible', 'user_error', 'deferred', 'external')),
  root_cause TEXT,
  solution_applied TEXT,
  preventive_action TEXT,
  customer_trained BOOLEAN DEFAULT false,
  follow_up_required BOOLEAN DEFAULT false,
  follow_up_date DATE,
  satisfaction_confirmed BOOLEAN,
  bw_counter_before INTEGER,
  bw_counter_after INTEGER,
  color_counter_before INTEGER,
  color_counter_after INTEGER,
  total_labor_cost NUMERIC(10,2) DEFAULT 0,
  total_materials_cost NUMERIC(10,2) DEFAULT 0,
  total_travel_cost NUMERIC(10,2) DEFAULT 0,
  total_cost NUMERIC(10,2) DEFAULT 0,
  contract_impact TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_ticket_checklist_ticket ON public.ticket_checklist_items(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_materials_ticket ON public.ticket_materials(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_labor_ticket ON public.ticket_labor(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_closure_ticket ON public.ticket_closure(ticket_id);

-- Enable RLS
ALTER TABLE public.ticket_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_labor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_closure ENABLE ROW LEVEL SECURITY;

-- RLS Policies for ticket_checklist_items
CREATE POLICY "Users can view checklist items for their company" ON public.ticket_checklist_items
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can insert checklist items for their company" ON public.ticket_checklist_items
  FOR INSERT WITH CHECK (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can update checklist items for their company" ON public.ticket_checklist_items
  FOR UPDATE USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can delete checklist items for their company" ON public.ticket_checklist_items
  FOR DELETE USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- RLS Policies for ticket_materials
CREATE POLICY "Users can view materials for their company" ON public.ticket_materials
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can insert materials for their company" ON public.ticket_materials
  FOR INSERT WITH CHECK (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can update materials for their company" ON public.ticket_materials
  FOR UPDATE USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can delete materials for their company" ON public.ticket_materials
  FOR DELETE USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- RLS Policies for ticket_labor
CREATE POLICY "Users can view labor for their company" ON public.ticket_labor
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can insert labor for their company" ON public.ticket_labor
  FOR INSERT WITH CHECK (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can update labor for their company" ON public.ticket_labor
  FOR UPDATE USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can delete labor for their company" ON public.ticket_labor
  FOR DELETE USING (company_id IN (SELECT get_user_companies(auth.uid())));

-- RLS Policies for ticket_closure
CREATE POLICY "Users can view closures for their company" ON public.ticket_closure
  FOR SELECT USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can insert closures for their company" ON public.ticket_closure
  FOR INSERT WITH CHECK (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can update closures for their company" ON public.ticket_closure
  FOR UPDATE USING (company_id IN (SELECT get_user_companies(auth.uid())));
CREATE POLICY "Users can delete closures for their company" ON public.ticket_closure
  FOR DELETE USING (company_id IN (SELECT get_user_companies(auth.uid())));
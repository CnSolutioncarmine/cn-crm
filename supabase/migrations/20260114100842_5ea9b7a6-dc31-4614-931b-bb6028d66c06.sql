-- Add RAL and employer contributions to employees
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS ral numeric,
ADD COLUMN IF NOT EXISTS employer_contributions_percent numeric DEFAULT 30;

-- Add intervention type to tickets
ALTER TABLE public.tickets 
ADD COLUMN IF NOT EXISTS intervention_type text DEFAULT 'on_site' CHECK (intervention_type IN ('on_site', 'laboratory', 'remote')),
ADD COLUMN IF NOT EXISTS labor_hours numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS travel_time_minutes integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS travel_km numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS vehicle_id uuid REFERENCES public.company_vehicles(id),
ADD COLUMN IF NOT EXISTS call_fee numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS labor_cost numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS travel_cost numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_cost numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_revenue numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_overtime boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS is_weekend boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS is_holiday boolean DEFAULT false;

-- Create ticket expense reports table to link tickets with expense reports
CREATE TABLE IF NOT EXISTS public.ticket_expense_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  expense_report_id uuid NOT NULL REFERENCES public.expense_reports(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(ticket_id, expense_report_id)
);

-- Enable RLS
ALTER TABLE public.ticket_expense_reports ENABLE ROW LEVEL SECURITY;

-- RLS policies for ticket_expense_reports
CREATE POLICY "Users can view ticket expense reports for their company" 
ON public.ticket_expense_reports 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t 
    JOIN public.company_memberships cm ON cm.company_id = t.company_id 
    WHERE t.id = ticket_expense_reports.ticket_id 
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can create ticket expense reports for their company" 
ON public.ticket_expense_reports 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.tickets t 
    JOIN public.company_memberships cm ON cm.company_id = t.company_id 
    WHERE t.id = ticket_expense_reports.ticket_id 
    AND cm.user_id = auth.uid()
  )
);

CREATE POLICY "Users can delete ticket expense reports for their company" 
ON public.ticket_expense_reports 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.tickets t 
    JOIN public.company_memberships cm ON cm.company_id = t.company_id 
    WHERE t.id = ticket_expense_reports.ticket_id 
    AND cm.user_id = auth.uid()
  )
);

-- Add counter-proposal columns to leave_requests
ALTER TABLE public.leave_requests
  ADD COLUMN IF NOT EXISTS counter_start_date DATE,
  ADD COLUMN IF NOT EXISTS counter_end_date DATE,
  ADD COLUMN IF NOT EXISTS counter_start_time TIME,
  ADD COLUMN IF NOT EXISTS counter_end_time TIME,
  ADD COLUMN IF NOT EXISTS counter_hours NUMERIC,
  ADD COLUMN IF NOT EXISTS counter_message TEXT,
  ADD COLUMN IF NOT EXISTS counter_proposed_by UUID REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS counter_proposed_at TIMESTAMPTZ;

-- Add 'controproposta' to leave_status enum
ALTER TYPE public.leave_status ADD VALUE IF NOT EXISTS 'controproposta';

-- Add scheduled end time and estimated duration for planning view
ALTER TABLE public.tickets 
  ADD COLUMN IF NOT EXISTS scheduled_end_time time without time zone,
  ADD COLUMN IF NOT EXISTS estimated_duration_minutes integer DEFAULT 60;

-- Create index for calendar planning queries
CREATE INDEX IF NOT EXISTS idx_tickets_planning 
  ON public.tickets (scheduled_date, assigned_to, scheduled_time) 
  WHERE scheduled_date IS NOT NULL;
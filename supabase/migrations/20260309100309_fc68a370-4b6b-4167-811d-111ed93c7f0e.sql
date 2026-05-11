
-- Add time fields for permesso
ALTER TABLE public.leave_requests 
  ADD COLUMN IF NOT EXISTS start_time TIME,
  ADD COLUMN IF NOT EXISTS end_time TIME;

-- Add dual approval columns
ALTER TABLE public.leave_requests
  ADD COLUMN IF NOT EXISTS manager_approved_by UUID REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS manager_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hr_approved_by UUID REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS hr_approved_at TIMESTAMPTZ;

-- Function to auto-set status to approvata when both approvals are in
CREATE OR REPLACE FUNCTION public.check_dual_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- If both manager and HR have approved, set status to approvata
  IF NEW.manager_approved_by IS NOT NULL AND NEW.hr_approved_by IS NOT NULL AND NEW.status = 'in_attesa' THEN
    NEW.status := 'approvata';
    NEW.approved_by := NEW.hr_approved_by;
    NEW.approved_at := now();
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger for dual approval
DROP TRIGGER IF EXISTS trg_check_dual_approval ON public.leave_requests;
CREATE TRIGGER trg_check_dual_approval
  BEFORE UPDATE ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.check_dual_approval();

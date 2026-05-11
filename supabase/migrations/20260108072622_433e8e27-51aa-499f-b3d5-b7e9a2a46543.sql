-- Function to insert approved leave requests into daily_work_summary
CREATE OR REPLACE FUNCTION public.insert_leave_into_attendance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_date_iter DATE;
  leave_status TEXT;
BEGIN
  -- Only trigger when status changes to 'approvata'
  IF NEW.status = 'approvata' AND (OLD.status IS NULL OR OLD.status <> 'approvata') THEN
    -- Map leave_type to attendance status
    CASE NEW.leave_type
      WHEN 'ferie' THEN leave_status := 'ferie';
      WHEN 'permesso' THEN leave_status := 'permesso';
      WHEN 'malattia' THEN leave_status := 'malattia';
      ELSE leave_status := 'assente';
    END CASE;

    -- Loop through each day in the leave period
    current_date_iter := NEW.start_date::DATE;
    WHILE current_date_iter <= NEW.end_date::DATE LOOP
      -- Skip weekends (Saturday = 6, Sunday = 0)
      IF EXTRACT(DOW FROM current_date_iter) NOT IN (0, 6) THEN
        -- Insert or update daily_work_summary
        INSERT INTO public.daily_work_summary (
          employee_id,
          work_date,
          status,
          total_hours,
          notes
        ) VALUES (
          NEW.employee_id,
          current_date_iter,
          leave_status,
          CASE 
            WHEN leave_status = 'permesso' AND NEW.hours IS NOT NULL THEN NEW.hours
            ELSE 8 -- Full day for ferie/malattia
          END,
          COALESCE(NEW.reason, 'Richiesta #' || NEW.id::TEXT)
        )
        ON CONFLICT (employee_id, work_date) 
        DO UPDATE SET 
          status = EXCLUDED.status,
          total_hours = EXCLUDED.total_hours,
          notes = EXCLUDED.notes,
          updated_at = NOW();
      END IF;
      
      current_date_iter := current_date_iter + INTERVAL '1 day';
    END LOOP;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on leave_requests
DROP TRIGGER IF EXISTS trigger_insert_leave_into_attendance ON public.leave_requests;
CREATE TRIGGER trigger_insert_leave_into_attendance
  AFTER UPDATE ON public.leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.insert_leave_into_attendance();

-- Add unique constraint on daily_work_summary if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'daily_work_summary_employee_date_unique'
  ) THEN
    ALTER TABLE public.daily_work_summary 
    ADD CONSTRAINT daily_work_summary_employee_date_unique 
    UNIQUE (employee_id, work_date);
  END IF;
END $$;
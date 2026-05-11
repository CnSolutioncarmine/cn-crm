
-- Function to sync employee to authorized_technicians
CREATE OR REPLACE FUNCTION public.sync_employee_to_authorized_technicians()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tech_type TEXT;
BEGIN
  -- On DELETE or role change away from tecnico: deactivate
  IF TG_OP = 'DELETE' THEN
    UPDATE authorized_technicians
    SET is_active = false, updated_at = now()
    WHERE company_id = OLD.company_id
      AND name = OLD.first_name || ' ' || OLD.last_name
      AND technician_type = CASE OLD.employment_type
        WHEN 'dipendente' THEN 'interno'
        WHEN 'collaboratore' THEN 'subfornitore'
        WHEN 'tecnico_esterno' THEN 'subfornitore'
        ELSE 'interno'
      END;
    RETURN OLD;
  END IF;

  -- Determine technician type from employment_type
  v_tech_type := CASE NEW.employment_type
    WHEN 'dipendente' THEN 'interno'
    WHEN 'collaboratore' THEN 'subfornitore'
    WHEN 'tecnico_esterno' THEN 'subfornitore'
    ELSE 'interno'
  END;

  -- If new role is NOT tecnico, deactivate any existing record
  IF NEW.company_role != 'tecnico' THEN
    IF TG_OP = 'UPDATE' AND OLD.company_role = 'tecnico' THEN
      UPDATE authorized_technicians
      SET is_active = false, updated_at = now()
      WHERE company_id = OLD.company_id
        AND name = OLD.first_name || ' ' || OLD.last_name;
    END IF;
    RETURN NEW;
  END IF;

  -- Upsert: insert or update the authorized technician
  INSERT INTO authorized_technicians (
    company_id, name, technician_type, role, is_active, start_date,
    end_date, created_at, updated_at
  ) VALUES (
    NEW.company_id,
    NEW.first_name || ' ' || NEW.last_name,
    v_tech_type,
    NEW.job_title,
    NEW.status = 'attivo',
    NEW.hire_date,
    NEW.end_date,
    now(),
    now()
  )
  ON CONFLICT ON CONSTRAINT uq_authorized_tech_company_name
  DO UPDATE SET
    technician_type = EXCLUDED.technician_type,
    role = EXCLUDED.role,
    is_active = EXCLUDED.is_active,
    start_date = EXCLUDED.start_date,
    end_date = EXCLUDED.end_date,
    updated_at = now();

  RETURN NEW;
END;
$$;

-- Add unique constraint for upsert (company_id + name)
ALTER TABLE authorized_technicians
ADD CONSTRAINT uq_authorized_tech_company_name UNIQUE (company_id, name);

-- Create trigger on employees table
DROP TRIGGER IF EXISTS trg_sync_employee_technicians ON employees;
CREATE TRIGGER trg_sync_employee_technicians
AFTER INSERT OR UPDATE OR DELETE ON employees
FOR EACH ROW
EXECUTE FUNCTION sync_employee_to_authorized_technicians();

-- Initial sync: insert all existing active technicians
INSERT INTO authorized_technicians (company_id, name, technician_type, role, is_active, start_date, end_date, created_at, updated_at)
SELECT
  e.company_id,
  e.first_name || ' ' || e.last_name,
  CASE e.employment_type
    WHEN 'dipendente' THEN 'interno'
    WHEN 'collaboratore' THEN 'subfornitore'
    WHEN 'tecnico_esterno' THEN 'subfornitore'
    ELSE 'interno'
  END,
  e.job_title,
  e.status = 'attivo',
  e.hire_date,
  e.end_date,
  now(),
  now()
FROM employees e
WHERE e.company_role = 'tecnico'
ON CONFLICT ON CONSTRAINT uq_authorized_tech_company_name
DO UPDATE SET
  technician_type = EXCLUDED.technician_type,
  role = EXCLUDED.role,
  is_active = EXCLUDED.is_active,
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  updated_at = now();

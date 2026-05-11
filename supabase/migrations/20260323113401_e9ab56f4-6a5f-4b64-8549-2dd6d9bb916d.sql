-- =============================================
-- FASE 1A: Nuovi campi strutturali su tickets
-- =============================================

-- Enum types
DO $$ BEGIN
  CREATE TYPE public.activity_origin_type AS ENUM ('manual','auto_on_log_creation','auto_on_log_closure','reopened_followup');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.closure_method_type AS ENUM ('otp','firma','override_admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- New columns on tickets
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS activity_origin public.activity_origin_type,
  ADD COLUMN IF NOT EXISTS closed_by_system boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS closure_reason_code text,
  ADD COLUMN IF NOT EXISTS closure_method public.closure_method_type,
  ADD COLUMN IF NOT EXISTS otp_verified_by uuid,
  ADD COLUMN IF NOT EXISTS closure_authorized_by uuid,
  ADD COLUMN IF NOT EXISTS is_manual_override boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid,
  ADD COLUMN IF NOT EXISTS deletion_reason text,
  ADD COLUMN IF NOT EXISTS is_archived boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS closure_session_id uuid;

-- Set activity_origin on existing activities
UPDATE public.tickets
SET activity_origin = 'manual'
WHERE ticket_category = 'attivita' AND activity_origin IS NULL;

-- =============================================
-- FASE 1B: Vincoli DB
-- =============================================

-- CHECK: LOG non può avere parent
ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS chk_log_no_parent;
ALTER TABLE public.tickets ADD CONSTRAINT chk_log_no_parent
  CHECK (ticket_category != 'log' OR parent_ticket_id IS NULL);

-- CHECK: attività deve avere parent
ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS chk_activity_has_parent;
ALTER TABLE public.tickets ADD CONSTRAINT chk_activity_has_parent
  CHECK (ticket_category != 'attivita' OR parent_ticket_id IS NOT NULL);

-- TRIGGER: parent di un'attività deve essere un LOG
CREATE OR REPLACE FUNCTION public.validate_activity_parent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.ticket_category = 'attivita' AND NEW.parent_ticket_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.tickets 
      WHERE id = NEW.parent_ticket_id 
        AND ticket_category = 'log'
        AND deleted_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Il parent di un''attività deve essere un LOG esistente (parent_ticket_id: %)', NEW.parent_ticket_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_activity_parent ON public.tickets;
CREATE TRIGGER trg_validate_activity_parent
  BEFORE INSERT OR UPDATE OF parent_ticket_id, ticket_category ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_activity_parent();

-- TRIGGER: LOG chiuso non può essere modificato (salvo override admin)
CREATE OR REPLACE FUNCTION public.protect_closed_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Solo per LOG chiusi
  IF OLD.ticket_category = 'log' AND OLD.status IN ('chiuso', 'risolto') THEN
    -- Permetti solo soft-delete (deleted_at) e archiviazione
    IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at 
       OR NEW.is_archived IS DISTINCT FROM OLD.is_archived THEN
      RETURN NEW;
    END IF;
    
    -- Permetti override admin esplicito
    IF NEW.closure_authorized_by IS NOT NULL AND NEW.closure_authorized_by IS DISTINCT FROM OLD.closure_authorized_by THEN
      RETURN NEW;
    END IF;
    
    -- Blocca qualsiasi altra modifica
    RAISE EXCEPTION 'Un LOG chiuso non può essere modificato. Usare override admin con motivazione.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_closed_log ON public.tickets;
CREATE TRIGGER trg_protect_closed_log
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_closed_log();
-- Add responsabile_tecnico to app_role enum if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_enum 
        WHERE enumtypid = (SELECT oid FROM pg_type WHERE typname = 'app_role')
        AND enumlabel = 'responsabile_tecnico'
    ) THEN
        ALTER TYPE public.app_role ADD VALUE 'responsabile_tecnico';
    END IF;
END $$;
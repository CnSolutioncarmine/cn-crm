-- Fix machines serial number uniqueness: allow same serial_number across different companies
DO $$
BEGIN
  -- Drop existing unique constraint if present
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'machines_serial_number_key'
      AND conrelid = 'public.machines'::regclass
  ) THEN
    ALTER TABLE public.machines DROP CONSTRAINT machines_serial_number_key;
  END IF;
END $$;

-- Create composite unique constraint per company
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'machines_company_id_serial_number_key'
      AND conrelid = 'public.machines'::regclass
  ) THEN
    ALTER TABLE public.machines
      ADD CONSTRAINT machines_company_id_serial_number_key UNIQUE (company_id, serial_number);
  END IF;
END $$;

-- Helpful index for queries
CREATE INDEX IF NOT EXISTS idx_machines_company_serial ON public.machines(company_id, serial_number);
ALTER TABLE public.dottore_vendors
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text;

-- Popolamento iniziale: split di display_name
UPDATE public.dottore_vendors
SET
  first_name = COALESCE(first_name, NULLIF(split_part(COALESCE(display_name, ''), ' ', 1), '')),
  last_name = COALESCE(
    last_name,
    NULLIF(
      CASE
        WHEN position(' ' in COALESCE(display_name, '')) > 0
          THEN substring(display_name from position(' ' in display_name) + 1)
        ELSE NULL
      END,
      ''
    )
  )
WHERE first_name IS NULL OR last_name IS NULL;
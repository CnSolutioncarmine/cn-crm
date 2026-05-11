-- Link ticket_photos to MIF (machine) and ensure auto-population
ALTER TABLE public.ticket_photos
  ADD COLUMN IF NOT EXISTS machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL;

ALTER TABLE public.ticket_photos
  ALTER COLUMN ticket_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ticket_photos_machine ON public.ticket_photos(machine_id);

-- Idempotency: avoid duplicate (ticket_id, photo_url) inserts
CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_photos_ticket_url
  ON public.ticket_photos(ticket_id, photo_url)
  WHERE ticket_id IS NOT NULL;

-- Trigger: auto-populate machine_id and company_id from the related ticket
CREATE OR REPLACE FUNCTION public.ticket_photos_autofill()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.ticket_id IS NOT NULL THEN
    IF NEW.machine_id IS NULL OR NEW.company_id IS NULL THEN
      SELECT
        COALESCE(NEW.machine_id, t.machine_id),
        COALESCE(NEW.company_id, t.company_id)
      INTO NEW.machine_id, NEW.company_id
      FROM public.tickets t
      WHERE t.id = NEW.ticket_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ticket_photos_autofill ON public.ticket_photos;
CREATE TRIGGER trg_ticket_photos_autofill
  BEFORE INSERT ON public.ticket_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.ticket_photos_autofill();

-- Backfill machine_id from existing tickets
UPDATE public.ticket_photos tp
SET machine_id = t.machine_id
FROM public.tickets t
WHERE tp.ticket_id = t.id
  AND tp.machine_id IS NULL
  AND t.machine_id IS NOT NULL;

-- Allow inserts/selects/deletes when only machine_id is set (manual MIF upload)
DROP POLICY IF EXISTS "Users can insert machine photos for their company" ON public.ticket_photos;
CREATE POLICY "Users can insert machine photos for their company"
ON public.ticket_photos
FOR INSERT
TO authenticated
WITH CHECK (
  ticket_id IS NULL
  AND machine_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.machines m
    WHERE m.id = machine_id
      AND public.user_belongs_to_company(m.company_id)
  )
);

DROP POLICY IF EXISTS "Users can view machine photos of their company" ON public.ticket_photos;
CREATE POLICY "Users can view machine photos of their company"
ON public.ticket_photos
FOR SELECT
TO authenticated
USING (
  (ticket_id IS NULL AND machine_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.machines m
    WHERE m.id = machine_id AND public.user_belongs_to_company(m.company_id)
  ))
  OR (company_id IS NOT NULL AND public.user_belongs_to_company(company_id))
);

DROP POLICY IF EXISTS "Users can delete machine photos of their company" ON public.ticket_photos;
CREATE POLICY "Users can delete machine photos of their company"
ON public.ticket_photos
FOR DELETE
TO authenticated
USING (
  (ticket_id IS NULL AND machine_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.machines m
    WHERE m.id = machine_id AND public.user_belongs_to_company(m.company_id)
  ))
  OR (company_id IS NOT NULL AND public.user_belongs_to_company(company_id))
);
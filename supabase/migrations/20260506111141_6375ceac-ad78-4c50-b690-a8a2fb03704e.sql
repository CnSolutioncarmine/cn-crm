
-- Make these buckets private. RLS on storage.objects already restricts uploads to authenticated users.
UPDATE storage.buckets SET public = false WHERE id IN ('ticket-photos','ticket-signatures','ticket-reports','intervention-photos');

-- Drop any existing public SELECT policies on these buckets, replace with authenticated-only
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname IN (
        'Public read ticket-photos','Public read ticket-signatures',
        'Public read ticket-reports','Public read intervention-photos',
        'ticket-photos public read','ticket-signatures public read',
        'ticket-reports public read','intervention-photos public read'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', p.policyname);
  END LOOP;
END$$;

-- Authenticated read for the four buckets
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Authenticated read private ticket buckets') THEN
    CREATE POLICY "Authenticated read private ticket buckets"
      ON storage.objects FOR SELECT TO authenticated
      USING (bucket_id IN ('ticket-photos','ticket-signatures','ticket-reports','intervention-photos'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Authenticated upload private ticket buckets') THEN
    CREATE POLICY "Authenticated upload private ticket buckets"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id IN ('ticket-photos','ticket-signatures','ticket-reports','intervention-photos'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Authenticated update private ticket buckets') THEN
    CREATE POLICY "Authenticated update private ticket buckets"
      ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id IN ('ticket-photos','ticket-signatures','ticket-reports','intervention-photos'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Authenticated delete private ticket buckets') THEN
    CREATE POLICY "Authenticated delete private ticket buckets"
      ON storage.objects FOR DELETE TO authenticated
      USING (bucket_id IN ('ticket-photos','ticket-signatures','ticket-reports','intervention-photos'));
  END IF;
END$$;

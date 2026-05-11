-- Aggiungi campi per i saldi ferie/permessi letti dalla busta paga
ALTER TABLE public.payroll_summaries
  ADD COLUMN IF NOT EXISTS vacation_balance_days numeric,
  ADD COLUMN IF NOT EXISTS vacation_used_ytd_days numeric,
  ADD COLUMN IF NOT EXISTS permission_balance_hours numeric,
  ADD COLUMN IF NOT EXISTS permission_used_ytd_hours numeric,
  ADD COLUMN IF NOT EXISTS payslip_pdf_url text,
  ADD COLUMN IF NOT EXISTS payslip_extracted_at timestamp with time zone;

-- Bucket privato per le buste paga
INSERT INTO storage.buckets (id, name, public)
VALUES ('payslips', 'payslips', false)
ON CONFLICT (id) DO NOTHING;

-- Policy: solo gli admin/HR possono vedere e gestire i payslip
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Admins can view payslips'
  ) THEN
    CREATE POLICY "Admins can view payslips"
      ON storage.objects FOR SELECT
      USING (
        bucket_id = 'payslips'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'hr')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Admins can upload payslips'
  ) THEN
    CREATE POLICY "Admins can upload payslips"
      ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'payslips'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'hr')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Admins can update payslips'
  ) THEN
    CREATE POLICY "Admins can update payslips"
      ON storage.objects FOR UPDATE
      USING (
        bucket_id = 'payslips'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'hr')
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Admins can delete payslips'
  ) THEN
    CREATE POLICY "Admins can delete payslips"
      ON storage.objects FOR DELETE
      USING (
        bucket_id = 'payslips'
        AND (
          public.has_role(auth.uid(), 'admin')
          OR public.has_role(auth.uid(), 'hr')
        )
      );
  END IF;
END $$;
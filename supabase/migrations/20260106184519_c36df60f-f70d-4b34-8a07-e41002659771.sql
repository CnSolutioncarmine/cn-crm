-- Crea bucket per scontrini/ricevute
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false);

-- Policy: Utenti autenticati possono vedere i propri scontrini
CREATE POLICY "Users can view own receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Policy: Utenti autenticati possono caricare i propri scontrini
CREATE POLICY "Users can upload own receipts"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Policy: Utenti autenticati possono eliminare i propri scontrini
CREATE POLICY "Users can delete own receipts"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Policy: Admin può vedere tutti gli scontrini
CREATE POLICY "Admin can view all receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts' AND
  public.is_hr_or_admin(auth.uid())
);
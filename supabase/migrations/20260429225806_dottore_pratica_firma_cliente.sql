-- Aggiunge tracciamento "firma cliente" sulle pratiche del Dottore.
-- La provvigione del vendor matura SOLO quando:
--   status IN ('installata','collaudo','attiva') AND customer_signed_at IS NOT NULL

ALTER TABLE public.dottore_pratiche
  ADD COLUMN IF NOT EXISTS customer_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS customer_signature_name text,
  ADD COLUMN IF NOT EXISTS customer_signature_url text;

CREATE INDEX IF NOT EXISTS idx_dottore_pratiche_signed
  ON public.dottore_pratiche (customer_signed_at)
  WHERE customer_signed_at IS NOT NULL;

-- Tracciamento fatturazione installazione contratto
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS installation_invoiced_at DATE,
  ADD COLUMN IF NOT EXISTS installation_invoice_number TEXT;

COMMENT ON COLUMN public.contracts.installation_invoiced_at IS 'Data in cui il costo di installazione una-tantum è stato fatturato (NULL = ancora da fatturare).';
COMMENT ON COLUMN public.contracts.installation_invoice_number IS 'Numero fattura che ha addebitato l''installazione una-tantum.';

CREATE INDEX IF NOT EXISTS idx_contracts_installation_pending
  ON public.contracts(id)
  WHERE installation_cost > 0 AND installation_invoiced_at IS NULL;


-- Add ERP sync tracking to invoices (CRM→BC)
ALTER TABLE public.invoices 
  ADD COLUMN IF NOT EXISTS erp_sync_status TEXT DEFAULT 'non_sincronizzato' CHECK (erp_sync_status IN ('non_sincronizzato', 'in_coda', 'sincronizzato', 'errore')),
  ADD COLUMN IF NOT EXISTS erp_tipork TEXT,
  ADD COLUMN IF NOT EXISTS erp_anno INTEGER,
  ADD COLUMN IF NOT EXISTS erp_serie TEXT,
  ADD COLUMN IF NOT EXISTS erp_numdoc INTEGER,
  ADD COLUMN IF NOT EXISTS erp_sync_error TEXT,
  ADD COLUMN IF NOT EXISTS erp_synced_at TIMESTAMPTZ;

-- Add ERP sync tracking to sales_documents (CRM→BC)
ALTER TABLE public.sales_documents 
  ADD COLUMN IF NOT EXISTS erp_sync_status TEXT DEFAULT 'non_sincronizzato' CHECK (erp_sync_status IN ('non_sincronizzato', 'in_coda', 'sincronizzato', 'errore')),
  ADD COLUMN IF NOT EXISTS erp_tipork TEXT,
  ADD COLUMN IF NOT EXISTS erp_anno INTEGER,
  ADD COLUMN IF NOT EXISTS erp_serie TEXT,
  ADD COLUMN IF NOT EXISTS erp_numdoc INTEGER,
  ADD COLUMN IF NOT EXISTS erp_sync_error TEXT,
  ADD COLUMN IF NOT EXISTS erp_synced_at TIMESTAMPTZ;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_invoices_erp_sync_status ON public.invoices(erp_sync_status) WHERE erp_sync_status = 'in_coda';
CREATE INDEX IF NOT EXISTS idx_sales_documents_erp_sync_status ON public.sales_documents(erp_sync_status) WHERE erp_sync_status = 'in_coda';

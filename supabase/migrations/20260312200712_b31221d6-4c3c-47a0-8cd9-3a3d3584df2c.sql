-- Add ERP document link to invoices for automatic matching
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS erp_document_id UUID REFERENCES public.erp_documents(id) ON DELETE SET NULL;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS erp_match_status TEXT DEFAULT 'non_collegato' CHECK (erp_match_status IN ('non_collegato', 'collegato', 'match_automatico', 'discrepanza'));
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS erp_match_notes TEXT;

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_invoices_erp_document_id ON public.invoices(erp_document_id) WHERE erp_document_id IS NOT NULL;

-- Function to automatically match ERP documents to CRM invoices
CREATE OR REPLACE FUNCTION public.match_erp_to_invoices(p_company_id UUID)
RETURNS TABLE(matched INTEGER, discrepancies INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_matched INTEGER := 0;
  v_discrepancies INTEGER := 0;
  r RECORD;
BEGIN
  -- Match fatture attive ERP to CRM invoices by client + date + amount
  FOR r IN
    SELECT 
      ed.id AS erp_doc_id,
      i.id AS invoice_id,
      ed.total_amount AS erp_total,
      i.total_amount AS crm_total,
      ABS(ed.total_amount - i.total_amount) AS diff
    FROM erp_documents ed
    JOIN invoices i ON i.company_id = ed.company_id
      AND i.client_id = ed.client_id
      AND i.issue_date = ed.document_date::date
      AND i.erp_document_id IS NULL
    WHERE ed.company_id = p_company_id
      AND ed.document_type = 'fattura_attiva'
      AND ed.client_id IS NOT NULL
    ORDER BY diff ASC
  LOOP
    IF r.diff < 0.02 THEN
      -- Exact match
      UPDATE invoices 
      SET erp_document_id = r.erp_doc_id,
          erp_match_status = 'match_automatico'
      WHERE id = r.invoice_id AND erp_document_id IS NULL;
      
      IF FOUND THEN v_matched := v_matched + 1; END IF;
    ELSIF r.diff < (r.erp_total * 0.01) THEN
      -- Close match (< 1% diff) - flag as discrepancy
      UPDATE invoices
      SET erp_document_id = r.erp_doc_id,
          erp_match_status = 'discrepanza',
          erp_match_notes = 'Differenza importo: € ' || ROUND(r.diff::numeric, 2)
      WHERE id = r.invoice_id AND erp_document_id IS NULL;
      
      IF FOUND THEN v_discrepancies := v_discrepancies + 1; END IF;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_matched, v_discrepancies;
END;
$$;

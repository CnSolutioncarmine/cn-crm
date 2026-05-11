import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';

export type ErpDocumentType = 
  | 'fattura_attiva' | 'fattura_passiva' 
  | 'ddt_vendita' | 'ddt_carico' | 'ddt_noleggio' | 'ddt_visione'
  | 'nota_credito' | 'nota_credito_cliente'
  | 'proforma' | 'movimento_interno' | 'rettifica_inventario' | 'altro';

export interface ErpDocument {
  id: string;
  company_id: string;
  erp_tipork: string;
  erp_anno: number;
  erp_serie: string;
  erp_numdoc: number;
  document_type: ErpDocumentType;
  document_date: string;
  document_number: string;
  erp_conto: number;
  client_id: string | null;
  supplier_id: string | null;
  erp_causale: number;
  causale_description: string;
  erp_flfatt: string;
  status: string;
  total_amount: number;
  taxable_amount: number;
  vat_amount: number;
  total_goods: number;
  discount1_percent: number;
  discount2_percent: number;
  discount_payment: number;
  payment_code: number;
  payment_date: string;
  paid_amount: number;
  agent_code: number;
  erp_riferimento: string;
  notes: string;
  erp_ultagg: string;
  erp_last_sync_at: string;
  created_at: string;
  updated_at: string;
}

export interface ErpDocumentLine {
  id: string;
  document_id: string;
  erp_riga: number;
  product_code: string;
  description: string;
  unit_of_measure: string;
  quantity: number;
  packages: number;
  unit_price: number;
  unit_price_vat_included: number;
  discount1: number;
  discount2: number;
  discount3: number;
  discount4: number;
  vat_code: number;
  line_total: number;
  warehouse_code: number;
  serial_number: string;
  lot_number: number;
  notes: string;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  fattura_attiva: 'Fattura Attiva',
  fattura_passiva: 'Fattura Passiva',
  ddt_vendita: 'DDT Vendita',
  ddt_carico: 'DDT Carico',
  ddt_noleggio: 'DDT C/Noleggio',
  ddt_visione: 'DDT C/Visione',
  nota_credito: 'Nota di Credito',
  nota_credito_cliente: 'NC Cliente',
  proforma: 'Proforma',
  movimento_interno: 'Mov. Interno',
  rettifica_inventario: 'Rettifica Inv.',
  altro: 'Altro',
};

export function getDocTypeLabel(type: string): string {
  return DOC_TYPE_LABELS[type] || type;
}

// All ERP documents for the company
export function useErpDocuments(documentType?: ErpDocumentType | ErpDocumentType[]) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['erp-documents', currentCompany?.id, documentType],
    queryFn: async () => {
      const PAGE_SIZE = 1000;
      let allData: any[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        let query = (supabase as any)
          .from('erp_documents')
          .select('*, client:clients(id, company_name)')
          .eq('company_id', currentCompany?.id)
          .order('document_date', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (documentType) {
          if (Array.isArray(documentType)) {
            query = query.in('document_type', documentType);
          } else {
            query = query.eq('document_type', documentType);
          }
        }

        const { data, error } = await query;
        if (error) throw error;
        allData = allData.concat(data || []);
        hasMore = (data?.length || 0) === PAGE_SIZE;
        from += PAGE_SIZE;
      }

      return allData as (ErpDocument & { client?: { id: string; company_name: string } })[];
    },
    enabled: !!currentCompany?.id,
  });
}

// ERP documents for a specific client
export function useClientErpDocuments(clientId?: string) {
  return useQuery({
    queryKey: ['erp-documents-client', clientId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('erp_documents')
        .select('*')
        .eq('client_id', clientId)
        .order('document_date', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as ErpDocument[];
    },
    enabled: !!clientId,
  });
}

// Single document with lines
export function useErpDocumentDetail(documentId?: string) {
  return useQuery({
    queryKey: ['erp-document-detail', documentId],
    queryFn: async () => {
      const { data: doc, error: docErr } = await (supabase as any)
        .from('erp_documents')
        .select('*, client:clients(id, company_name, email, phone)')
        .eq('id', documentId)
        .single();
      if (docErr) throw docErr;

      const { data: lines, error: linesErr } = await (supabase as any)
        .from('erp_document_lines')
        .select('*')
        .eq('document_id', documentId)
        .order('erp_riga');
      if (linesErr) throw linesErr;

      return { ...doc, lines: lines || [] } as ErpDocument & { lines: ErpDocumentLine[]; client?: any };
    },
    enabled: !!documentId,
  });
}

// Stats for dashboard
export function useErpDocumentStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['erp-document-stats', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('erp_documents')
        .select('document_type, total_amount, erp_flfatt')
        .eq('company_id', currentCompany?.id);
      if (error) throw error;

      const docs = data || [];
      const stats = {
        fattureAttive: docs.filter((d: any) => d.document_type === 'fattura_attiva').length,
        fatturePassive: docs.filter((d: any) => d.document_type === 'fattura_passiva').length,
        ddtVendita: docs.filter((d: any) => d.document_type === 'ddt_vendita').length,
        ddtCarico: docs.filter((d: any) => d.document_type === 'ddt_carico').length,
        ddtNoleggio: docs.filter((d: any) => d.document_type === 'ddt_noleggio').length,
        ddtDaFatturare: docs.filter((d: any) => 
          ['ddt_vendita', 'ddt_noleggio', 'ddt_visione'].includes(d.document_type) && d.erp_flfatt !== 'S'
        ).length,
        totaleVendite: docs
          .filter((d: any) => d.document_type === 'fattura_attiva')
          .reduce((sum: number, d: any) => sum + (d.total_amount || 0), 0),
        totaleAcquisti: docs
          .filter((d: any) => d.document_type === 'fattura_passiva')
          .reduce((sum: number, d: any) => sum + (d.total_amount || 0), 0),
      };
      return stats;
    },
    enabled: !!currentCompany?.id,
  });
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export type PurchaseDocumentType = 'ordine' | 'ddt_carico' | 'fattura';
export type PurchaseDocumentStatus = 'bozza' | 'confermato' | 'parziale' | 'evaso' | 'annullato';

export interface PurchaseDocument {
  id: string;
  company_id: string;
  supplier_id: string;
  document_type: PurchaseDocumentType;
  document_number: string;
  document_date: string;
  supplier_document_number?: string;
  supplier_document_date?: string;
  parent_document_id?: string;
  origin_document_id?: string;
  delivery_address?: string;
  payment_terms?: string;
  payment_method?: string;
  status: PurchaseDocumentStatus;
  expected_delivery?: string;
  actual_delivery?: string;
  due_date?: string;
  subtotal: number;
  discount_total: number;
  taxable_amount: number;
  vat_amount: number;
  total_amount: number;
  discount1_percent: number;
  discount2_percent: number;
  discount3_percent: number;
  notes?: string;
  internal_notes?: string;
  created_at: string;
  updated_at: string;
  supplier?: {
    id: string;
    name: string;
  };
}

export interface PurchaseDocumentLine {
  id: string;
  document_id: string;
  line_number: number;
  line_type: 'product' | 'service' | 'description' | 'discount';
  product_id?: string;
  product_code?: string;
  description: string;
  quantity: number;
  unit_of_measure: string;
  received_quantity: number;
  invoiced_quantity: number;
  unit_price: number;
  list_price?: number;
  price_variance?: number;
  discount1_percent: number;
  discount2_percent: number;
  discount3_percent: number;
  discount4_percent: number;
  vat_rate: number;
  vat_code?: string;
  line_total: number;
  vat_amount: number;
  origin_line_id?: string;
  warehouse_id?: string;
  lot_number?: string;
  serial_number?: string;
  expiry_date?: string;
  notes?: string;
  created_at: string;
}

export interface CreatePurchaseDocumentData {
  supplier_id: string;
  document_type: PurchaseDocumentType;
  document_date?: string;
  supplier_document_number?: string;
  supplier_document_date?: string;
  delivery_address?: string;
  payment_terms?: string;
  payment_method?: string;
  expected_delivery?: string;
  discount1_percent?: number;
  discount2_percent?: number;
  discount3_percent?: number;
  notes?: string;
  internal_notes?: string;
}

// Lista documenti acquisto
export function usePurchaseDocuments(documentType?: PurchaseDocumentType) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['purchase-documents', currentCompany?.id, documentType],
    queryFn: async () => {
      let query = supabase
        .from('purchase_documents')
        .select(`
          *,
          supplier:suppliers(id, name)
        `)
        .eq('company_id', currentCompany?.id)
        .order('document_date', { ascending: false });

      if (documentType) {
        query = query.eq('document_type', documentType);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PurchaseDocument[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Dettaglio documento
export function usePurchaseDocument(documentId?: string) {
  return useQuery({
    queryKey: ['purchase-document', documentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchase_documents')
        .select(`
          *,
          supplier:suppliers(id, name, email, phone, vat_number)
        `)
        .eq('id', documentId)
        .single();
      if (error) throw error;
      return data as PurchaseDocument;
    },
    enabled: !!documentId,
  });
}

// Righe documento
export function usePurchaseDocumentLines(documentId?: string) {
  return useQuery({
    queryKey: ['purchase-document-lines', documentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('purchase_document_lines')
        .select('*')
        .eq('document_id', documentId)
        .order('line_number');
      if (error) throw error;
      return data as PurchaseDocumentLine[];
    },
    enabled: !!documentId,
  });
}

// Creazione documento
export function useCreatePurchaseDocument() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreatePurchaseDocumentData) => {
      const insertData: Record<string, unknown> = {
        supplier_id: data.supplier_id,
        document_type: data.document_type,
        document_date: data.document_date,
        supplier_document_number: data.supplier_document_number,
        supplier_document_date: data.supplier_document_date,
        delivery_address: data.delivery_address,
        payment_terms: data.payment_terms,
        payment_method: data.payment_method,
        expected_delivery: data.expected_delivery,
        discount1_percent: data.discount1_percent,
        discount2_percent: data.discount2_percent,
        discount3_percent: data.discount3_percent,
        notes: data.notes,
        internal_notes: data.internal_notes,
        company_id: currentCompany?.id,
        status: 'bozza',
      };
      const { data: result, error } = await supabase
        .from('purchase_documents')
        .insert(insertData as any)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-documents'] });
      toast.success('Documento creato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Aggiornamento documento
export function useUpdatePurchaseDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PurchaseDocument> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('purchase_documents')
        .update(data as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-documents'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-document', variables.id] });
      toast.success('Documento aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Eliminazione documento
export function useDeletePurchaseDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('purchase_documents')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-documents'] });
      toast.success('Documento eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Gestione righe
export function useCreatePurchaseDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Partial<PurchaseDocumentLine>) => {
      const { data: result, error } = await supabase
        .from('purchase_document_lines')
        .insert(data as any)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-document-lines', variables.document_id] });
      queryClient.invalidateQueries({ queryKey: ['purchase-document', variables.document_id] });
    },
  });
}

export function useUpdatePurchaseDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<PurchaseDocumentLine> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('purchase_document_lines')
        .update(data as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-document-lines', result.document_id] });
      queryClient.invalidateQueries({ queryKey: ['purchase-document', result.document_id] });
    },
  });
}

export function useDeletePurchaseDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, documentId }: { id: string; documentId: string }) => {
      const { error } = await supabase
        .from('purchase_document_lines')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return documentId;
    },
    onSuccess: (documentId) => {
      queryClient.invalidateQueries({ queryKey: ['purchase-document-lines', documentId] });
      queryClient.invalidateQueries({ queryKey: ['purchase-document', documentId] });
    },
  });
}

// Storico prezzi
export function usePurchasePriceHistory(productCode?: string, supplierId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['purchase-price-history', currentCompany?.id, productCode, supplierId],
    queryFn: async () => {
      let query = supabase
        .from('purchase_price_history')
        .select(`
          *,
          supplier:suppliers(id, name)
        `)
        .eq('company_id', currentCompany?.id)
        .order('purchase_date', { ascending: false })
        .limit(50);

      if (productCode) {
        query = query.eq('product_code', productCode);
      }
      if (supplierId) {
        query = query.eq('supplier_id', supplierId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}

// Evasione documento (crea documento successivo)
export function useEvadePurchaseDocument() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      sourceDocumentId,
      targetType,
      selectedLineIds,
    }: {
      sourceDocumentId: string;
      targetType: PurchaseDocumentType;
      selectedLineIds?: string[];
    }) => {
      const { data: sourceDoc, error: sourceError } = await supabase
        .from('purchase_documents')
        .select('*')
        .eq('id', sourceDocumentId)
        .single();
      if (sourceError) throw sourceError;

      const newDocData: Record<string, unknown> = {
        company_id: currentCompany?.id,
        supplier_id: sourceDoc.supplier_id,
        document_type: targetType,
        parent_document_id: sourceDocumentId,
        origin_document_id: sourceDoc.origin_document_id || sourceDocumentId,
        delivery_address: sourceDoc.delivery_address,
        payment_terms: sourceDoc.payment_terms,
        payment_method: sourceDoc.payment_method,
        discount1_percent: sourceDoc.discount1_percent,
        discount2_percent: sourceDoc.discount2_percent,
        discount3_percent: sourceDoc.discount3_percent,
        notes: sourceDoc.notes,
        status: 'bozza',
      };

      const { data: newDoc, error: newDocError } = await supabase
        .from('purchase_documents')
        .insert(newDocData as any)
        .select()
        .single();
      if (newDocError) throw newDocError;

      let linesQuery = supabase
        .from('purchase_document_lines')
        .select('*')
        .eq('document_id', sourceDocumentId);

      if (selectedLineIds && selectedLineIds.length > 0) {
        linesQuery = linesQuery.in('id', selectedLineIds);
      }

      const { data: sourceLines, error: linesError } = await linesQuery;
      if (linesError) throw linesError;

      if (sourceLines && sourceLines.length > 0) {
        const newLines = sourceLines.map((line, idx) => ({
          document_id: newDoc.id,
          line_number: idx + 1,
          line_type: line.line_type,
          product_id: line.product_id,
          product_code: line.product_code,
          description: line.description,
          quantity: targetType === 'ddt_carico' 
            ? line.quantity - (line.received_quantity || 0)
            : line.quantity - (line.invoiced_quantity || 0),
          unit_of_measure: line.unit_of_measure,
          unit_price: line.unit_price,
          list_price: line.list_price,
          discount1_percent: line.discount1_percent,
          discount2_percent: line.discount2_percent,
          discount3_percent: line.discount3_percent,
          discount4_percent: line.discount4_percent,
          vat_rate: line.vat_rate,
          vat_code: line.vat_code,
          origin_line_id: line.id,
          warehouse_id: line.warehouse_id,
          lot_number: line.lot_number,
          serial_number: line.serial_number,
          notes: line.notes,
        })).filter(l => l.quantity > 0);

        if (newLines.length > 0) {
          const { error: insertLinesError } = await supabase
            .from('purchase_document_lines')
            .insert(newLines as any);
          if (insertLinesError) throw insertLinesError;
        }
      }

      return newDoc;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchase-documents'] });
      toast.success('Documento evaso con successo');
    },
    onError: (error) => {
      toast.error('Errore evasione: ' + error.message);
    },
  });
}

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

// Types
export type DocumentType = 'preventivo' | 'ordine' | 'ddt' | 'fattura';
export type DocumentStatus = 'bozza' | 'confermato' | 'parziale' | 'evaso' | 'annullato';

export interface SalesDocument {
  id: string;
  company_id: string;
  client_id: string;
  document_type: DocumentType;
  document_number: string;
  document_date: string;
  parent_document_id?: string;
  origin_document_id?: string;
  billing_address_id?: string;
  shipping_address_id?: string;
  agent_id?: string;
  price_list_id?: string;
  payment_terms?: string;
  payment_method?: string;
  status: DocumentStatus;
  valid_until?: string;
  expected_delivery?: string;
  delivery_date?: string;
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
  // Joined data
  client?: {
    id: string;
    company_name: string;
  };
  agent?: {
    id: string;
    name: string;
  };
}

export interface SalesDocumentLine {
  id: string;
  document_id: string;
  line_number: number;
  line_type: 'product' | 'service' | 'description' | 'discount' | 'gift';
  product_id?: string;
  product_code?: string;
  description: string;
  quantity: number;
  unit_of_measure: string;
  delivered_quantity: number;
  invoiced_quantity: number;
  unit_price: number;
  discount1_percent: number;
  discount2_percent: number;
  discount3_percent: number;
  discount4_percent: number;
  vat_rate: number;
  vat_code?: string;
  is_gift: boolean;
  gift_vat_included: boolean;
  line_total: number;
  vat_amount: number;
  origin_line_id?: string;
  warehouse_id?: string;
  lot_number?: string;
  serial_number?: string;
  notes?: string;
  created_at: string;
  // Joined
  product?: {
    id: string;
    name: string;
    sku: string;
  };
}

export interface CreateSalesDocumentData {
  client_id: string;
  document_type: DocumentType;
  document_date?: string;
  parent_document_id?: string;
  billing_address_id?: string;
  shipping_address_id?: string;
  agent_id?: string;
  price_list_id?: string;
  payment_terms?: string;
  payment_method?: string;
  valid_until?: string;
  expected_delivery?: string;
  discount1_percent?: number;
  discount2_percent?: number;
  discount3_percent?: number;
  notes?: string;
  internal_notes?: string;
}

export interface CreateSalesDocumentLineData {
  document_id: string;
  line_number: number;
  line_type?: string;
  product_id?: string;
  product_code?: string;
  description: string;
  quantity: number;
  unit_of_measure?: string;
  unit_price: number;
  discount1_percent?: number;
  discount2_percent?: number;
  discount3_percent?: number;
  discount4_percent?: number;
  vat_rate?: number;
  vat_code?: string;
  is_gift?: boolean;
  gift_vat_included?: boolean;
  warehouse_id?: string;
  lot_number?: string;
  serial_number?: string;
  notes?: string;
}

// Hook per documenti vendita
export function useSalesDocuments(documentType?: DocumentType, status?: DocumentStatus) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['sales-documents', currentCompany?.id, documentType, status],
    queryFn: async () => {
      let query = supabase
        .from('sales_documents')
        .select(`
          *,
          client:clients(id, company_name, business_sign),
          agent:sales_agents(id, name)
        `)
        .eq('company_id', currentCompany?.id)
        .order('document_date', { ascending: false });

      if (documentType) {
        query = query.eq('document_type', documentType);
      }
      if (status) {
        query = query.eq('status', status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as SalesDocument[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Hook per singolo documento
export function useSalesDocument(documentId: string | null) {
  return useQuery({
    queryKey: ['sales-document', documentId],
    queryFn: async () => {
      if (!documentId) return null;
      const { data, error } = await supabase
        .from('sales_documents')
        .select(`
          *,
          client:clients(id, company_name, vat_number, fiscal_code, pec, sdi),
          agent:sales_agents(id, name, commission_percent)
        `)
        .eq('id', documentId)
        .single();
      if (error) throw error;
      return data as SalesDocument;
    },
    enabled: !!documentId,
  });
}

// Hook per righe documento
export function useSalesDocumentLines(documentId: string | null) {
  return useQuery({
    queryKey: ['sales-document-lines', documentId],
    queryFn: async () => {
      if (!documentId) return [];
      const { data, error } = await supabase
        .from('sales_document_lines')
        .select(`
          *,
          product:products(id, name, sku)
        `)
        .eq('document_id', documentId)
        .order('line_number');
      if (error) throw error;
      return data as SalesDocumentLine[];
    },
    enabled: !!documentId,
  });
}

// Creazione documento
export function useCreateSalesDocument() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateSalesDocumentData) => {
      const insertData: Record<string, unknown> = {
        client_id: data.client_id,
        document_type: data.document_type,
        document_date: data.document_date,
        billing_address_id: data.billing_address_id,
        shipping_address_id: data.shipping_address_id,
        agent_id: data.agent_id,
        price_list_id: data.price_list_id,
        payment_terms: data.payment_terms,
        payment_method: data.payment_method,
        discount1_percent: data.discount1_percent,
        discount2_percent: data.discount2_percent,
        discount3_percent: data.discount3_percent,
        notes: data.notes,
        internal_notes: data.internal_notes,
        expected_delivery: data.expected_delivery,
        valid_until: data.valid_until,
        company_id: currentCompany?.id,
        status: 'bozza',
      };
      const { data: result, error } = await supabase
        .from('sales_documents')
        .insert(insertData as any)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-documents'] });
      toast.success('Documento creato');
    },
    onError: (error) => {
      toast.error('Errore nella creazione: ' + error.message);
    },
  });
}

// Aggiornamento documento
export function useUpdateSalesDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SalesDocument> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('sales_documents')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sales-documents'] });
      queryClient.invalidateQueries({ queryKey: ['sales-document', data.id] });
      toast.success('Documento aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Eliminazione documento
export function useDeleteSalesDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sales_documents')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-documents'] });
      toast.success('Documento eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Creazione riga
export function useCreateSalesDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateSalesDocumentLineData) => {
      const { data: result, error } = await supabase
        .from('sales_document_lines')
        .insert(data)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sales-document-lines', data.document_id] });
      queryClient.invalidateQueries({ queryKey: ['sales-document', data.document_id] });
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Aggiornamento riga
export function useUpdateSalesDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SalesDocumentLine> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('sales_document_lines')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sales-document-lines', data.document_id] });
      queryClient.invalidateQueries({ queryKey: ['sales-document', data.document_id] });
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Eliminazione riga
export function useDeleteSalesDocumentLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, documentId }: { id: string; documentId: string }) => {
      const { error } = await supabase
        .from('sales_document_lines')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { documentId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sales-document-lines', data.documentId] });
      queryClient.invalidateQueries({ queryKey: ['sales-document', data.documentId] });
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

// Evasione documento (preventivo->ordine, ordine->ddt, ddt->fattura)
export function useEvadeDocument() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ 
      sourceDocumentId, 
      targetType,
      selectedLineIds 
    }: { 
      sourceDocumentId: string; 
      targetType: DocumentType;
      selectedLineIds?: string[];
    }) => {
      // 1. Ottieni documento origine
      const { data: sourceDoc, error: sourceError } = await supabase
        .from('sales_documents')
        .select('*')
        .eq('id', sourceDocumentId)
        .single();
      if (sourceError) throw sourceError;

      // 2. Crea nuovo documento
      const newDocData: Record<string, unknown> = {
        company_id: currentCompany?.id,
        client_id: sourceDoc.client_id,
        document_type: targetType,
        parent_document_id: sourceDocumentId,
        origin_document_id: sourceDoc.origin_document_id || sourceDocumentId,
        billing_address_id: sourceDoc.billing_address_id,
        shipping_address_id: sourceDoc.shipping_address_id,
        agent_id: sourceDoc.agent_id,
        price_list_id: sourceDoc.price_list_id,
        payment_terms: sourceDoc.payment_terms,
        payment_method: sourceDoc.payment_method,
        discount1_percent: sourceDoc.discount1_percent,
        discount2_percent: sourceDoc.discount2_percent,
        discount3_percent: sourceDoc.discount3_percent,
        notes: sourceDoc.notes,
        status: 'bozza',
      };
      const { data: newDoc, error: newDocError } = await supabase
        .from('sales_documents')
        .insert(newDocData as any)
        .select()
        .single();
      if (newDocError) throw newDocError;

      // 3. Copia righe
      let linesQuery = supabase
        .from('sales_document_lines')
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
          quantity: targetType === 'ddt' || targetType === 'fattura' 
            ? line.quantity - (line.delivered_quantity || 0) 
            : line.quantity,
          unit_of_measure: line.unit_of_measure,
          unit_price: line.unit_price,
          discount1_percent: line.discount1_percent,
          discount2_percent: line.discount2_percent,
          discount3_percent: line.discount3_percent,
          discount4_percent: line.discount4_percent,
          vat_rate: line.vat_rate,
          vat_code: line.vat_code,
          is_gift: line.is_gift,
          gift_vat_included: line.gift_vat_included,
          origin_line_id: line.id,
          warehouse_id: line.warehouse_id,
          lot_number: line.lot_number,
          serial_number: line.serial_number,
          notes: line.notes,
        }));

        const { error: insertLinesError } = await supabase
          .from('sales_document_lines')
          .insert(newLines);
        if (insertLinesError) throw insertLinesError;
      }

      // 4. Aggiorna stato documento origine
      const newStatus = selectedLineIds && selectedLineIds.length < (sourceLines?.length || 0) 
        ? 'parziale' 
        : 'evaso';
      
      await supabase
        .from('sales_documents')
        .update({ status: newStatus })
        .eq('id', sourceDocumentId);

      return newDoc;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['sales-documents'] });
      toast.success(`Documento ${data.document_number} creato`);
    },
    onError: (error) => {
      toast.error('Errore evasione: ' + error.message);
    },
  });
}

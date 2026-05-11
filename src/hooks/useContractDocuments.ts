import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractDocument {
  id: string;
  contract_id: string;
  company_id: string | null;
  doc_type_code: string | null;
  doc_type_name: string | null;
  doc_date: string | null;
  doc_series: string | null;
  doc_number: string | null;
  doc_total: number;
  row_total: number;
  cost_total: number;
  log_code: string | null;
  activity_code: string | null;
  created_at: string;
}

export interface ContractDocumentRow {
  id: string;
  document_id: string;
  row_type: string | null;
  deposit: string | null;
  flag_r: string | null;
  article_code: string | null;
  article_position: number | null;
  description: string | null;
  unit_of_measure: string | null;
  quantity: number;
  price: number;
  cost: number;
  markup1: number;
  markup2: number;
  discount1: number;
  discount2: number;
  discount3: number;
  discount4: number;
  code: string | null;
  counterpart: string | null;
  final_price: number | null;
  created_at: string;
}

export function useContractDocuments(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['contract-documents', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contract_documents')
        .select('*')
        .eq('contract_id', contractId)
        .order('doc_date', { ascending: false });

      if (error) throw error;
      return data as ContractDocument[];
    },
    enabled: !!contractId,
  });

  const createDocumentMutation = useMutation({
    mutationFn: async (doc: Omit<ContractDocument, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from('contract_documents')
        .insert({ ...doc, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-documents', contractId] });
      toast.success('Documento aggiunto');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('contract_documents')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-documents', contractId] });
      toast.success('Documento eliminato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  return {
    documents,
    isLoading,
    createDocument: createDocumentMutation.mutate,
    deleteDocument: deleteDocumentMutation.mutate,
    isCreating: createDocumentMutation.isPending,
    isDeleting: deleteDocumentMutation.isPending,
  };
}

export function useContractDocumentRows(documentId: string | null) {
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['contract-document-rows', documentId],
    queryFn: async () => {
      if (!documentId) return [];
      const { data, error } = await supabase
        .from('contract_document_rows')
        .select('*')
        .eq('document_id', documentId)
        .order('article_position', { ascending: true });

      if (error) throw error;
      return data as ContractDocumentRow[];
    },
    enabled: !!documentId,
  });

  return {
    rows,
    isLoading,
  };
}

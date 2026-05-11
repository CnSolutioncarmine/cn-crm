import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface FreeBillingRow {
  id: string;
  contract_id: string;
  company_id: string | null;
  period_from: string | null;
  period_to: string | null;
  issue_date: string | null;
  total_amount: number;
  description: string | null;
  notes: string | null;
  status: string;
  article_code: string | null;
  article_position: number | null;
  article_description: string | null;
  unit_of_measure: string | null;
  counterpart: string | null;
  billing_client_code: string | null;
  payment_code: string | null;
  bank_code: string | null;
  agency_code: string | null;
  our_bank: string | null;
  vat_code: string | null;
  doc_type: string | null;
  created_at: string;
  updated_at: string;
}

export function useFreeBillingRows(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: freeBillingRows = [], isLoading } = useQuery({
    queryKey: ['free-billing-rows', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('free_billing_rows')
        .select('*')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as FreeBillingRow[];
    },
    enabled: !!contractId,
  });

  const createMutation = useMutation({
    mutationFn: async (row: Omit<FreeBillingRow, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('free_billing_rows')
        .insert({ ...row, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['free-billing-rows', contractId] });
      toast.success('Riga libera creata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<FreeBillingRow> & { id: string }) => {
      const { data, error } = await supabase
        .from('free_billing_rows')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['free-billing-rows', contractId] });
      toast.success('Riga aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('free_billing_rows')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['free-billing-rows', contractId] });
      toast.success('Riga eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  // Calculate total
  const total = freeBillingRows.reduce((acc, row) => acc + (row.total_amount || 0), 0);

  return {
    freeBillingRows,
    isLoading,
    total,
    createFreeBillingRow: createMutation.mutate,
    updateFreeBillingRow: updateMutation.mutate,
    deleteFreeBillingRow: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

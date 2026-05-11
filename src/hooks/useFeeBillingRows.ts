import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface FeeBillingRow {
  id: string;
  contract_id: string;
  company_id: string | null;
  period_from: string;
  period_to: string;
  issue_date: string | null;
  financial_amount: number;
  service_amount: number;
  fee_amount: number;
  contractual_fee: number;
  status: 'to_process' | 'draft' | 'invoiced' | 'cancelled';
  description: string | null;
  notes: string | null;
  doc_type: string | null;
  invoice_number: string | null;
  invoice_series: string | null;
  invoice_date: string | null;
  counterpart_code: string | null;
  is_bank_billed: boolean | null;
  created_at: string;
  updated_at: string;
}

export function useFeeBillingRows(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: feeBillingRows = [], isLoading } = useQuery({
    queryKey: ['fee-billing-rows', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fee_billing_rows')
        .select('*')
        .eq('contract_id', contractId)
        .order('period_from', { ascending: true });

      if (error) throw error;
      return data as FeeBillingRow[];
    },
    enabled: !!contractId,
  });

  const createMutation = useMutation({
    mutationFn: async (row: Omit<FeeBillingRow, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('fee_billing_rows')
        .insert({ ...row, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows', contractId] });
      toast.success('Riga fatturazione canone creata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<FeeBillingRow> & { id: string }) => {
      const { data, error } = await supabase
        .from('fee_billing_rows')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows', contractId] });
      toast.success('Riga aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('fee_billing_rows')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows', contractId] });
      toast.success('Riga eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  // Calculate totals (separate bank-billed from company-billed)
  const companyBilledRows = feeBillingRows.filter(r => !r.is_bank_billed);
  const bankBilledRows = feeBillingRows.filter(r => r.is_bank_billed);

  const totals = companyBilledRows.reduce(
    (acc, row) => ({
      financial: acc.financial + (row.financial_amount || 0),
      service: acc.service + (row.service_amount || 0),
      fee: acc.fee + (row.fee_amount || 0),
      contractual: acc.contractual + (row.contractual_fee || 0),
    }),
    { financial: 0, service: 0, fee: 0, contractual: 0 }
  );

  const bankTotals = bankBilledRows.reduce(
    (acc, row) => ({
      financial: acc.financial + (row.financial_amount || 0),
      service: acc.service + (row.service_amount || 0),
      fee: acc.fee + (row.fee_amount || 0),
      contractual: acc.contractual + (row.contractual_fee || 0),
    }),
    { financial: 0, service: 0, fee: 0, contractual: 0 }
  );

  return {
    feeBillingRows,
    isLoading,
    totals,
    bankTotals,
    createFeeBillingRow: createMutation.mutate,
    updateFeeBillingRow: updateMutation.mutate,
    deleteFeeBillingRow: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

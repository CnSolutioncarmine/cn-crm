import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractTermination {
  id: string;
  contract_id: string;
  company_id: string | null;
  termination_reason: string | null;
  termination_date: string | null;
  materials_delivered: any;
  checklist_completed: boolean;
  notes: string | null;
  signed_by_cn: string | null;
  signed_by_client: string | null;
  created_at: string;
  updated_at: string;
}

export function useContractTermination(contractId: string | null) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['contract-termination', contractId];

  const { data: termination, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!contractId) return null;
      const { data, error } = await supabase
        .from('contract_termination_records')
        .select('*')
        .eq('contract_id', contractId)
        .maybeSingle();
      if (error) throw error;
      return data as ContractTermination | null;
    },
    enabled: !!contractId,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: Partial<ContractTermination>) => {
      const payload = { ...values, contract_id: contractId!, company_id: currentCompany?.id, updated_at: new Date().toISOString() };
      if (termination?.id) {
        const { data, error } = await supabase.from('contract_termination_records').update(payload).eq('id', termination.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase.from('contract_termination_records').insert(payload as any).select().single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Dati cessazione salvati');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return { termination, isLoading, saveTermination: saveMutation.mutate, isSaving: saveMutation.isPending };
}

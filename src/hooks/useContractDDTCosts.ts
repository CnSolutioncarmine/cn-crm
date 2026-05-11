import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ContractDDTCost {
  id: string;
  contract_id: string;
  company_id: string;
  document_date: string;
  document_number: string | null;
  description: string | null;
  cost_type: string;
  amount: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useContractDDTCosts(contractId: string | undefined) {
  return useQuery({
    queryKey: ['contract-ddt-costs', contractId],
    queryFn: async () => {
      if (!contractId) return [];
      const { data, error } = await supabase
        .from('contract_ddt_costs')
        .select('*')
        .eq('contract_id', contractId)
        .order('document_date', { ascending: false });
      if (error) throw error;
      return data as ContractDDTCost[];
    },
    enabled: !!contractId,
  });
}

export function useAddContractDDTCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<ContractDDTCost, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('contract_ddt_costs')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['contract-ddt-costs', data.contract_id] });
      queryClient.invalidateQueries({ queryKey: ['contract-cost-analytics'] });
    },
  });
}

export function useDeleteContractDDTCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, contractId }: { id: string; contractId: string }) => {
      const { error } = await supabase.from('contract_ddt_costs').delete().eq('id', id);
      if (error) throw error;
      return contractId;
    },
    onSuccess: (contractId) => {
      queryClient.invalidateQueries({ queryKey: ['contract-ddt-costs', contractId] });
      queryClient.invalidateQueries({ queryKey: ['contract-cost-analytics'] });
    },
  });
}

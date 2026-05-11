import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractExcludedPart {
  id: string;
  contract_id: string;
  company_id: string | null;
  part_type: 'spare' | 'consumable';
  part_code: string;
  part_name: string | null;
  description: string | null;
  extended_description: string | null;
  created_at: string;
}

export function useContractExcludedParts(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: excludedParts = [], isLoading } = useQuery({
    queryKey: ['contract-excluded-parts', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contract_excluded_parts')
        .select('*')
        .eq('contract_id', contractId)
        .order('part_type', { ascending: true })
        .order('part_code', { ascending: true });

      if (error) throw error;
      return data as ContractExcludedPart[];
    },
    enabled: !!contractId,
  });

  const createMutation = useMutation({
    mutationFn: async (part: Omit<ContractExcludedPart, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from('contract_excluded_parts')
        .insert({ ...part, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-excluded-parts', contractId] });
      toast.success('Ricambio/consumabile aggiunto');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('contract_excluded_parts')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-excluded-parts', contractId] });
      toast.success('Ricambio/consumabile rimosso');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  return {
    excludedParts,
    isLoading,
    spareParts: excludedParts.filter(p => p.part_type === 'spare'),
    consumables: excludedParts.filter(p => p.part_type === 'consumable'),
    createExcludedPart: createMutation.mutate,
    deleteExcludedPart: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ContractCustomProperty {
  id: string;
  contract_id: string;
  company_id: string | null;
  name: string;
  property_type: 'text' | 'number' | 'date' | 'boolean';
  value: string | null;
  default_level: string | null;
  value_level: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export function useContractCustomProperties(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: customProperties = [], isLoading } = useQuery({
    queryKey: ['contract-custom-properties', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contract_custom_properties')
        .select('*')
        .eq('contract_id', contractId)
        .order('name', { ascending: true });

      if (error) throw error;
      return data as ContractCustomProperty[];
    },
    enabled: !!contractId,
  });

  const createMutation = useMutation({
    mutationFn: async (property: Omit<ContractCustomProperty, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('contract_custom_properties')
        .insert({ ...property, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-custom-properties', contractId] });
      toast.success('Caratteristica aggiunta');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ContractCustomProperty> & { id: string }) => {
      const { data, error } = await supabase
        .from('contract_custom_properties')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-custom-properties', contractId] });
      toast.success('Caratteristica aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('contract_custom_properties')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-custom-properties', contractId] });
      toast.success('Caratteristica eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  return {
    customProperties,
    isLoading,
    createCustomProperty: createMutation.mutate,
    updateCustomProperty: updateMutation.mutate,
    deleteCustomProperty: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

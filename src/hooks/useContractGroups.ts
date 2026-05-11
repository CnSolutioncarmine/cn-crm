import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';

export interface ContractGroup {
  id: string;
  company_id: string | null;
  client_id: string;
  group_name: string;
  group_number: string | null;
  total_monthly_fee: number;
  billing_type: string | null;
  payment_terms: string | null;
  duration_months: number;
  start_date: string | null;
  end_date: string | null;
  bank_practice_number: string | null;
  bank_received_amount: number;
  financing_type: string | null;
  top_up: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useContractGroups(clientId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['contract-groups', currentCompany?.id, clientId],
    queryFn: async () => {
      let query = supabase
        .from('contract_groups')
        .select('*')
        .eq('company_id', currentCompany!.id)
        .order('created_at', { ascending: false });

      if (clientId) {
        query = query.eq('client_id', clientId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ContractGroup[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useContractGroup(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['contract-group', groupId],
    queryFn: async () => {
      if (!groupId) return null;
      const { data, error } = await supabase
        .from('contract_groups')
        .select('*')
        .eq('id', groupId)
        .single();
      if (error) throw error;
      return data as ContractGroup;
    },
    enabled: !!groupId,
  });
}

export function useCreateContractGroup() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Omit<ContractGroup, 'id' | 'created_at' | 'updated_at' | 'company_id' | 'top_up' | 'group_number'> & { top_up?: number }) => {
      const { data: result, error } = await supabase
        .from('contract_groups')
        .insert({ ...data, company_id: currentCompany?.id } as any)
        .select()
        .single();
      if (error) throw error;
      return result as ContractGroup;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-groups'] });
    },
  });
}

export function useUpdateContractGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<ContractGroup> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('contract_groups')
        .update(data as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contract-groups'] });
      queryClient.invalidateQueries({ queryKey: ['contract-group'] });
    },
  });
}

// Get contracts that belong to a group
export function useContractsByGroup(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['contracts-by-group', groupId],
    queryFn: async () => {
      if (!groupId) return [];
      const { data, error } = await supabase
        .from('contracts')
        .select('id, contract_number, contract_type, status, monthly_fee, group_fee_share, start_date, end_date, top_up, client:clients(id, company_name), machine:machines(id, brand, model, serial_number, category)')
        .eq('contract_group_id', groupId);
      if (error) throw error;
      return data;
    },
    enabled: !!groupId,
  });
}

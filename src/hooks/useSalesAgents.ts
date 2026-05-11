import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface SalesAgent {
  id: string;
  company_id: string;
  employee_id?: string;
  agent_code: string;
  name: string;
  email?: string;
  phone?: string;
  zone?: string;
  commission_percent: number;
  is_active: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateSalesAgentData {
  agent_code: string;
  name: string;
  employee_id?: string;
  email?: string;
  phone?: string;
  zone?: string;
  commission_percent?: number;
  notes?: string;
}

export function useSalesAgents() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['sales-agents', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_agents')
        .select('*')
        .eq('company_id', currentCompany?.id)
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return data as SalesAgent[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateSalesAgent() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateSalesAgentData) => {
      const { data: result, error } = await supabase
        .from('sales_agents')
        .insert({
          ...data,
          company_id: currentCompany?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-agents'] });
      toast.success('Agente creato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useUpdateSalesAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SalesAgent> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('sales_agents')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-agents'] });
      toast.success('Agente aggiornato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

export function useDeleteSalesAgent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sales_agents')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-agents'] });
      toast.success('Agente eliminato');
    },
    onError: (error) => {
      toast.error('Errore: ' + error.message);
    },
  });
}

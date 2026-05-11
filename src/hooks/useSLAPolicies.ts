import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';

export interface SLAPolicy {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  
  response_time_low: number;
  response_time_normal: number;
  response_time_high: number;
  response_time_critical: number;
  
  resolution_time_low: number;
  resolution_time_normal: number;
  resolution_time_high: number;
  resolution_time_critical: number;
  
  business_hours_only: boolean;
  business_start: string;
  business_end: string;
  working_days: number[];
  
  is_default: boolean;
  is_active: boolean;
  
  created_at: string;
  updated_at: string;
}

export type CreateSLAPolicyData = {
  name: string;
  description?: string | null;
  response_time_low?: number;
  response_time_normal?: number;
  response_time_high?: number;
  response_time_critical?: number;
  resolution_time_low?: number;
  resolution_time_normal?: number;
  resolution_time_high?: number;
  resolution_time_critical?: number;
  business_hours_only?: boolean;
  business_start?: string;
  business_end?: string;
  working_days?: number[];
  is_default?: boolean;
  is_active?: boolean;
};

export function useSLAPolicies() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['sla-policies', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('sla_policies')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('name');
      
      if (error) throw error;
      return data as SLAPolicy[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useSLAPolicy(id: string | undefined) {
  return useQuery({
    queryKey: ['sla-policy', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from('sla_policies')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data as SLAPolicy;
    },
    enabled: !!id,
  });
}

export function useDefaultSLAPolicy() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['sla-policy-default', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from('sla_policies')
        .select('*')
        .eq('company_id', currentCompany.id)
        .eq('is_default', true)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as SLAPolicy | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateSLAPolicy() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (data: CreateSLAPolicyData) => {
      const { data: result, error } = await supabase
        .from('sla_policies')
        .insert([{ 
          name: data.name,
          description: data.description,
          response_time_low: data.response_time_low,
          response_time_normal: data.response_time_normal,
          response_time_high: data.response_time_high,
          response_time_critical: data.response_time_critical,
          resolution_time_low: data.resolution_time_low,
          resolution_time_normal: data.resolution_time_normal,
          resolution_time_high: data.resolution_time_high,
          resolution_time_critical: data.resolution_time_critical,
          business_hours_only: data.business_hours_only,
          business_start: data.business_start,
          business_end: data.business_end,
          working_days: data.working_days,
          is_default: data.is_default,
          is_active: data.is_active,
          company_id: currentCompany?.id,
        }])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sla-policies'] });
      toast.success('Policy SLA creata con successo');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateSLAPolicy() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SLAPolicy> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('sla_policies')
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sla-policies'] });
      toast.success('Policy SLA aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteSLAPolicy() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sla_policies')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sla-policies'] });
      toast.success('Policy SLA eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useSetDefaultSLAPolicy() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (id: string) => {
      // First, unset all defaults for this company
      await supabase
        .from('sla_policies')
        .update({ is_default: false })
        .eq('company_id', currentCompany?.id);
      
      // Then set the new default
      const { error } = await supabase
        .from('sla_policies')
        .update({ is_default: true })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sla-policies'] });
      queryClient.invalidateQueries({ queryKey: ['sla-policy-default'] });
      toast.success('Policy SLA impostata come predefinita');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

// Helper per formattare minuti in testo leggibile
export function formatSLATime(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  } else if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  } else {
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    return hours > 0 ? `${days}g ${hours}h` : `${days}g`;
  }
}

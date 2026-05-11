import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from '@/hooks/use-toast';

export interface SalesReferrer {
  id: string;
  company_id: string;
  referrer_type: 'azienda' | 'libero_professionista';
  company_name: string | null;
  first_name: string;
  last_name: string;
  fiscal_code: string | null;
  vat_number: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  commission_percent: number;
  iban: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type CreateReferrerData = Omit<SalesReferrer, 'id' | 'company_id' | 'created_at' | 'updated_at'>;

export function useSalesReferrers() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['sales-referrers', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_referrers')
        .select('*')
        .eq('company_id', currentCompany!.id)
        .eq('is_active', true)
        .order('last_name');
      if (error) throw error;
      return data as SalesReferrer[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAllSalesReferrers() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['sales-referrers-all', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales_referrers')
        .select('*')
        .eq('company_id', currentCompany!.id)
        .order('last_name');
      if (error) throw error;
      return data as SalesReferrer[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateReferrer() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<CreateReferrerData>) => {
      const { data: result, error } = await supabase
        .from('sales_referrers')
        .insert({ ...data, company_id: currentCompany!.id } as any)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-referrers'] });
      queryClient.invalidateQueries({ queryKey: ['sales-referrers-all'] });
      toast({ title: 'Segnalatore creato con successo' });
    },
    onError: (error: any) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useUpdateReferrer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<SalesReferrer> & { id: string }) => {
      const { data: result, error } = await supabase
        .from('sales_referrers')
        .update(data as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-referrers'] });
      queryClient.invalidateQueries({ queryKey: ['sales-referrers-all'] });
      toast({ title: 'Segnalatore aggiornato' });
    },
    onError: (error: any) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

export function useDeleteReferrer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sales_referrers')
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-referrers'] });
      queryClient.invalidateQueries({ queryKey: ['sales-referrers-all'] });
      toast({ title: 'Segnalatore eliminato' });
    },
    onError: (error: any) => {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    },
  });
}

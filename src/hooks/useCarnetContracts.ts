import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useEffect } from 'react';

export interface CarnetContract {
  id: string;
  contract_number: string;
  client_id: string;
  carnet_hours: number | null;
  carnet_hours_remaining: number | null;
  carnet_hourly_rate: number | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  client: {
    id: string;
    company_name: string;
  } | null;
}

export interface CarnetTransaction {
  id: string;
  contract_id: string;
  hours: number;
  transaction_type: string;
  description: string | null;
  is_gift: boolean | null;
  created_at: string | null;
  ticket_id: string | null;
}

export function useCarnetContracts() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  // Realtime: auto-refresh when carnet_transactions or contracts change
  useEffect(() => {
    if (!currentCompany?.id) return;

    const channel = supabase
      .channel('carnet-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'carnet_transactions',
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['carnet-contracts', currentCompany.id] });
        queryClient.invalidateQueries({ queryKey: ['carnet-transactions'] });
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'contracts',
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['carnet-contracts', currentCompany.id] });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [currentCompany?.id, queryClient]);

  return useQuery({
    queryKey: ['carnet-contracts', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from('contracts')
        .select(`
          id, contract_number, client_id, carnet_hours, carnet_hours_remaining,
          carnet_hourly_rate, status, start_date, end_date,
          client:clients!contracts_client_id_fkey(id, company_name)
        `)
        .eq('company_id', currentCompany.id)
        .eq('contract_type', 'carnet_ore')
        .in('status', ['attivo', 'bozza'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as CarnetContract[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCarnetTransactions(contractId: string | null) {
  return useQuery({
    queryKey: ['carnet-transactions', contractId],
    queryFn: async () => {
      if (!contractId) return [];
      const { data, error } = await supabase
        .from('carnet_transactions')
        .select('id, contract_id, hours, transaction_type, description, is_gift, created_at, ticket_id')
        .eq('contract_id', contractId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as CarnetTransaction[];
    },
    enabled: !!contractId,
  });
}

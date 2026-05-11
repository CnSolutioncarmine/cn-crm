import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useMachineFullCard(machineId: string | undefined) {
  // Last 5 tickets for this machine
  const tickets = useQuery({
    queryKey: ['machine_full_card', 'tickets', machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tickets')
        .select('id, subject, status, priority, ticket_type, created_at, closed_at, assigned_to')
        .eq('machine_id', machineId!)
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
    enabled: !!machineId,
  });

  // Active contract
  const contract = useQuery({
    queryKey: ['machine_full_card', 'contract', machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('contracts')
        .select('id, contract_number, contract_type, status, start_date, end_date, monthly_fee, included_copies_bw, included_copies_color')
        .eq('machine_id', machineId!)
        .in('status', ['attivo', 'bozza'])
        .order('start_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!machineId,
  });

  // Counter readings history (last 10)
  const counters = useQuery({
    queryKey: ['machine_full_card', 'counters', machineId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('meter_readings')
        .select('id, counter_bw, counter_color, reading_at, source')
        .eq('machine_id', machineId!)
        .order('reading_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data?.reverse() || []; // chronological order for chart
    },
    enabled: !!machineId,
  });

  return {
    tickets,
    contract,
    counters,
    isLoading: tickets.isLoading || contract.isLoading || counters.isLoading,
  };
}

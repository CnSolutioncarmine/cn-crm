import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useGenerateLogsFromPlanning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      contractId,
      month,
      year,
    }: {
      contractId: string;
      month: number;
      year: number;
    }) => {
      const { data, error } = await supabase.rpc('generate_logs_from_planning', {
        p_contract_id: contractId,
        p_month: month,
        p_year: year,
      });
      if (error) throw error;
      return data as { generated: number; logs: Array<{ log_id: string; ticket_number: string }> };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['contract-service-planning'] });
      queryClient.invalidateQueries({ queryKey: ['logs'] });
    },
  });
}

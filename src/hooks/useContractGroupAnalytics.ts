import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ContractGroupAnalytics {
  group_id: string;
  group_name: string;
  total_monthly_fee: number;
  bank_received_amount: number;
  financing_type: string;
  duration_months: number;
  elapsed_months: number;
  contract_value: number;
  revenue: number;
  total_intervention_cost: number;
  total_ddt_cost: number;
  total_machine_cost: number;
  total_costs: number;
  total_interventions: number;
  margin: number;
  margin_percent: number;
  projected_end_cost: number;
  projected_end_margin: number;
  fee_share_sum: number;
  fee_share_balanced: boolean;
  contracts: Array<{
    id: string;
    contract_number: string;
    contract_type: string;
    status: string;
    group_fee_share: number | null;
    analytics: any;
  }>;
  monthly_costs: Array<{ month: string; intervention_cost: number; ddt_cost: number }> | null;
}

export function useContractGroupAnalytics(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['contract-group-analytics', groupId],
    queryFn: async () => {
      if (!groupId) return null;
      const { data, error } = await supabase.rpc('get_contract_group_analytics', {
        p_group_id: groupId,
      });
      if (error) throw error;
      return data as unknown as ContractGroupAnalytics;
    },
    enabled: !!groupId,
  });
}

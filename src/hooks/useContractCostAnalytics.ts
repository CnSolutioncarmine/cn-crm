import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface ContractCostAnalytics {
  intervention_count: number;
  total_technician_cost: number;
  total_travel_time_cost: number;
  total_vehicle_cost: number;
  total_equipment_cost: number;
  total_other_costs: number;
  total_intervention_cost: number;
  total_ddt_cost: number;
  total_machine_cost: number;
  total_top_up: number;
  total_costs: number;
  contract_value: number;
  monthly_fee: number;
  revenue: number;
  margin: number;
  margin_percent: number;
  elapsed_months: number;
  duration_months: number;
  avg_cost_per_intervention: number;
  avg_interventions_per_month: number;
  projected_annual_cost: number;
  projected_end_cost: number;
  projected_end_margin: number;
  monthly_costs: Array<{ month: string; intervention_cost: number; ddt_cost: number }> | null;
}

export function useContractCostAnalytics(contractId: string | undefined) {
  return useQuery({
    queryKey: ['contract-cost-analytics', contractId],
    queryFn: async () => {
      if (!contractId) return null;
      const { data, error } = await supabase.rpc('get_contract_cost_analytics', {
        p_contract_id: contractId,
      });
      if (error) throw error;
      return data as unknown as ContractCostAnalytics;
    },
    enabled: !!contractId,
  });
}

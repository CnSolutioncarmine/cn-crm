import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface InterventionCost {
  id: string;
  ticket_id: string;
  contract_id: string | null;
  company_id: string;
  technician_hourly_rate: number;
  regular_hours: number;
  overtime_hours: number;
  overtime_multiplier: number;
  travel_surcharge: number;
  total_technician_cost: number;
  vehicle_fixed_cost: number;
  vehicle_km: number;
  vehicle_km_rate: number;
  vehicle_forfait: number;
  total_vehicle_cost: number;
  equipment_cost: number;
  consumables_cost: number;
  spare_parts_cost: number;
  total_equipment_cost: number;
  external_expenses: number;
  tolls_parking: number;
  other_costs: number;
  other_costs_notes: string | null;
  total_other_costs: number;
  total_cost: number;
  travel_time_minutes: number;
  travel_time_cost: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type InterventionCostInput = Omit<InterventionCost, 
  'id' | 'total_technician_cost' | 'total_vehicle_cost' | 'total_equipment_cost' | 'total_other_costs' | 'total_cost' | 'travel_time_cost' | 'created_at' | 'updated_at'
>;

export function useInterventionCosts(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['intervention-costs', ticketId],
    queryFn: async () => {
      if (!ticketId) return null;
      const { data, error } = await supabase
        .from('intervention_costs')
        .select('*')
        .eq('ticket_id', ticketId)
        .maybeSingle();
      if (error) throw error;
      return data as InterventionCost | null;
    },
    enabled: !!ticketId,
  });
}

export function useUpsertInterventionCosts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InterventionCostInput) => {
      const { data, error } = await supabase
        .from('intervention_costs')
        .upsert(input, { onConflict: 'ticket_id' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['intervention-costs', data.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ['contract-cost-analytics'] });
    },
  });
}

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface MachineFullHistory {
  tickets: Array<{
    id: string;
    ticket_number: string;
    subject: string;
    status: string;
    ticket_category: string;
    intervention_type: string;
    created_at: string;
    closed_at: string | null;
    resolved_at: string | null;
    priority: string;
    resolution_type: string | null;
    resolution_notes: string | null;
    technician_name: string | null;
  }>;
  sessions: Array<{
    id: string;
    ticket_id: string;
    started_at: string;
    ended_at: string | null;
    work_duration_minutes: number | null;
    travel_duration_minutes: number | null;
    travel_distance_km: number | null;
    notes: string | null;
    technician_name: string | null;
  }>;
  costs: Array<{
    ticket_id: string;
    total_cost: number;
    total_technician_cost: number;
    total_vehicle_cost: number;
    total_equipment_cost: number;
  }>;
  parts: Array<{
    ticket_id: string;
    parts: Array<{
      name: string;
      code: string | null;
      quantity: number;
      cost: number;
      type: string;
    }>;
  }>;
  counters: Array<Array<{
    date: string;
    mono: number | null;
    color: number | null;
    source: string | null;
  }>>;
  total_interventions: number;
  total_cost: number;
  total_parts_cost: number;
}

export function useMachineFullHistory(machineId: string | undefined) {
  return useQuery({
    queryKey: ['machine-full-history', machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data, error } = await supabase.rpc('get_machine_full_history', {
        p_machine_id: machineId,
      });
      if (error) throw error;
      return data as unknown as MachineFullHistory;
    },
    enabled: !!machineId,
  });
}

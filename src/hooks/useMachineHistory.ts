import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type MachineEventType = 
  | "installation"
  | "relocation"
  | "replacement"
  | "repair"
  | "status_change"
  | "contract_change"
  | "counter_anomaly"
  | "decommission";

export interface MachineHistoryEvent {
  id: string;
  machine_id: string;
  event_type: MachineEventType;
  event_date: string;
  from_client_id: string | null;
  to_client_id: string | null;
  from_location: string | null;
  to_location: string | null;
  from_status: string | null;
  to_status: string | null;
  related_ticket_id: string | null;
  related_contract_id: string | null;
  notes: string | null;
  metadata: Record<string, unknown> | null;
  created_by: string | null;
  created_at: string;
  // Joined data
  from_client?: { company_name: string } | null;
  to_client?: { company_name: string } | null;
  related_ticket?: { subject: string } | null;
  related_contract?: { contract_number: string } | null;
}

export const useMachineHistory = (machineId: string | null) => {
  return useQuery({
    queryKey: ["machine_history", machineId],
    queryFn: async () => {
      if (!machineId) return [];

      const { data, error } = await supabase
        .from("machine_history")
        .select(`
          *,
          from_client:clients!machine_history_from_client_id_fkey(company_name),
          to_client:clients!machine_history_to_client_id_fkey(company_name),
          related_ticket:tickets!machine_history_related_ticket_id_fkey(subject),
          related_contract:contracts!machine_history_related_contract_id_fkey(contract_number)
        `)
        .eq("machine_id", machineId)
        .order("event_date", { ascending: false });

      if (error) throw error;
      return data as unknown as MachineHistoryEvent[];
    },
    enabled: !!machineId,
  });
};

export interface CreateMachineHistoryData {
  machine_id: string;
  event_type: MachineEventType;
  event_date?: string;
  from_client_id?: string;
  to_client_id?: string;
  from_location?: string;
  to_location?: string;
  from_status?: string;
  to_status?: string;
  related_ticket_id?: string;
  related_contract_id?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
}

export const useCreateMachineHistoryEvent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (eventData: CreateMachineHistoryData) => {
      const { data: result, error } = await supabase
        .from("machine_history")
        .insert([{
          machine_id: eventData.machine_id,
          event_type: eventData.event_type,
          event_date: eventData.event_date,
          from_client_id: eventData.from_client_id,
          to_client_id: eventData.to_client_id,
          from_location: eventData.from_location,
          to_location: eventData.to_location,
          from_status: eventData.from_status,
          to_status: eventData.to_status,
          related_ticket_id: eventData.related_ticket_id,
          related_contract_id: eventData.related_contract_id,
          notes: eventData.notes
        }])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ["machine_history", variables.machine_id] 
      });
      toast.success("Evento registrato nello storico");
    },
    onError: (error) => {
      toast.error("Errore nella registrazione dell'evento");
      console.error(error);
    },
  });
};

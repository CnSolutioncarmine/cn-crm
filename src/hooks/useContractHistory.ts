import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ContractEventType = 
  | "created"
  | "renewed"
  | "modified"
  | "suspended"
  | "terminated"
  | "machine_changed";

export interface ContractHistoryEvent {
  id: string;
  contract_id: string;
  event_type: ContractEventType;
  event_date: string;
  from_machine_id: string | null;
  to_machine_id: string | null;
  from_status: string | null;
  to_status: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  // Joined data
  from_machine?: { brand: string; model: string; serial_number: string } | null;
  to_machine?: { brand: string; model: string; serial_number: string } | null;
}

export const useContractHistory = (contractId: string | null) => {
  return useQuery({
    queryKey: ["contract_history", contractId],
    queryFn: async () => {
      if (!contractId) return [];

      const { data, error } = await supabase
        .from("contract_history")
        .select(`
          *,
          from_machine:machines!contract_history_from_machine_id_fkey(brand, model, serial_number),
          to_machine:machines!contract_history_to_machine_id_fkey(brand, model, serial_number)
        `)
        .eq("contract_id", contractId)
        .order("event_date", { ascending: false });

      if (error) throw error;
      return data as unknown as ContractHistoryEvent[];
    },
    enabled: !!contractId,
  });
};

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface TransferRow {
  id: string;
  event_date: string;
  machine_id: string;
  from_client_id: string | null;
  to_client_id: string | null;
  from_location: string | null;
  to_location: string | null;
  notes: string | null;
  metadata: any;
  created_by: string | null;
  created_at: string;
  machine?: { brand: string; model: string; serial_number: string } | null;
  from_client?: { company_name: string } | null;
  to_client?: { company_name: string } | null;
}

export const useMachineTransfers = () => {
  return useQuery({
    queryKey: ["machine_transfers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("machine_history")
        .select(`
          *,
          machine:machines!machine_history_machine_id_fkey(brand, model, serial_number),
          from_client:clients!machine_history_from_client_id_fkey(company_name),
          to_client:clients!machine_history_to_client_id_fkey(company_name)
        `)
        .eq("event_type", "relocation")
        .order("event_date", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data || []) as unknown as TransferRow[];
    },
  });
};

export interface TransferMachineInput {
  machine_id: string;
  to_client_id: string;
  to_address?: string;
  to_city?: string;
  to_province?: string;
  to_cap?: string;
  reason_code: string;
  reason_notes: string;
  event_date?: string;
  reset_counters?: boolean;
  mode?: "subentro" | "termina_e_nuovo" | "solo_macchina" | "stacca_e_conguaglia";
  contract_ids?: string[];
  new_contract_id?: string;
}

export const useTransferMachine = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TransferMachineInput) => {
      const { data, error } = await supabase.rpc("transfer_machine_v2", {
        p_machine_id: input.machine_id,
        p_to_client_id: input.to_client_id,
        p_to_address: input.to_address ?? null,
        p_to_city: input.to_city ?? null,
        p_to_province: input.to_province ?? null,
        p_to_cap: input.to_cap ?? null,
        p_reason_code: input.reason_code,
        p_reason_notes: input.reason_notes,
        p_event_date: input.event_date ?? new Date().toISOString(),
        p_reset_counters: input.reset_counters ?? false,
        p_mode: input.mode ?? "solo_macchina",
        p_contract_ids: input.contract_ids ?? null,
        p_new_contract_id: input.new_contract_id ?? null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["machine_transfers"] });
      qc.invalidateQueries({ queryKey: ["machines"] });
      qc.invalidateQueries({ queryKey: ["machine_history"] });
      qc.invalidateQueries({ queryKey: ["contracts"] });
      qc.invalidateQueries({ queryKey: ["machine_active_contracts"] });
      toast.success("Trasferimento MIF registrato");
    },
    onError: (e: any) => {
      toast.error("Errore trasferimento: " + (e?.message || ""));
    },
  });
};

export interface MachineActiveContract {
  contract_id: string;
  contract_number: string;
  contract_type: string | null;
  status: string | null;
  monthly_fee: number | null;
  start_date: string | null;
  end_date: string | null;
  client_id: string;
}

export const useMachineActiveContracts = (machineId: string | undefined) => {
  return useQuery({
    queryKey: ["machine_active_contracts", machineId],
    enabled: !!machineId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contract_machines")
        .select(`
          contract_id,
          contract:contracts!contract_machines_contract_id_fkey(
            id, contract_number, contract_type, status, monthly_fee, start_date, end_date, client_id, terminated_at
          )
        `)
        .eq("machine_id", machineId!);
      if (error) throw error;
      const rows = (data || [])
        .map((r: any) => r.contract)
        .filter((c: any) => c && (c.status === "active" || c.status === "attivo") && !c.terminated_at)
        .map((c: any) => ({
          contract_id: c.id,
          contract_number: c.contract_number,
          contract_type: c.contract_type,
          status: c.status,
          monthly_fee: c.monthly_fee,
          start_date: c.start_date,
          end_date: c.end_date,
          client_id: c.client_id,
        })) as MachineActiveContract[];
      return rows;
    },
  });
};

export const useTransferBlockers = (machineId: string | undefined) => {
  return useQuery({
    queryKey: ["transfer_blockers", machineId],
    enabled: !!machineId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("check_transfer_blockers", {
        p_machine_id: machineId!,
      });
      if (error) throw error;
      return data as { warnings: Array<{ level: string; code: string; message: string }>; active_contracts: number };
    },
  });
};

export interface TransferSnapshot {
  history_id: string;
  event_date: string;
  from_client_name: string | null;
  to_client_name: string | null;
  mode: string | null;
  reason_code: string | null;
  baseline_before_bw: number | null;
  baseline_before_color: number | null;
  current_at_transfer_bw: number | null;
  current_at_transfer_color: number | null;
  baseline_after_bw: number | null;
  baseline_after_color: number | null;
  used_at_origin_bw: number | null;
  used_at_origin_color: number | null;
  closing_reading_id: string | null;
  notes: string | null;
}

export const useMachineTransferSnapshots = (machineId: string | undefined) => {
  return useQuery({
    queryKey: ["machine_transfer_snapshots", machineId],
    enabled: !!machineId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_machine_transfer_snapshot", {
        p_machine_id: machineId!,
      });
      if (error) throw error;
      return (data || []) as TransferSnapshot[];
    },
  });
};
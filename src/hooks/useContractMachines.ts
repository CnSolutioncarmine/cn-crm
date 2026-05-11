import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type OwnershipType = 'company' | 'bank' | 'client';

export const OWNERSHIP_LABELS: Record<OwnershipType, string> = {
  company: "CN Solution (Noleggio Diretto)",
  bank: "Banca (Finanziato)",
  client: "Cliente (Acquistato)",
};

export const OWNERSHIP_SHORT_LABELS: Record<OwnershipType, string> = {
  company: "CN Solution",
  bank: "Banca",
  client: "Cliente",
};

export interface ContractMachine {
  id: string;
  contract_id: string;
  machine_id: string;
  start_date: string;
  end_date: string | null;
  sla_enabled: boolean;
  included_copies_bw: number;
  included_copies_color: number;
  extra_copy_cost_bw: number;
  extra_copy_cost_color: number;
  location_name: string | null;
  location_address: string | null;
  is_primary: boolean;
  machine_type: string;
  replacement_reason: string | null;
  notes: string | null;
  company_id: string | null;
  ownership_type: OwnershipType;
  created_at: string;
  updated_at: string;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    current_counter_bw: number | null;
    current_counter_color: number | null;
    installation_date: string | null;
    machine_type: "mono" | "color" | "multifunzione" | string | null;
  };
}

export interface CreateContractMachineData {
  contract_id: string;
  machine_id: string;
  start_date: string;
  end_date?: string | null;
  sla_enabled?: boolean;
  included_copies_bw?: number;
  included_copies_color?: number;
  extra_copy_cost_bw?: number;
  extra_copy_cost_color?: number;
  location_name?: string;
  location_address?: string;
  is_primary?: boolean;
  machine_type?: string;
  ownership_type?: OwnershipType;
  notes?: string;
}

export function useContractMachines(contractId: string | undefined) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-machines", contractId],
    queryFn: async () => {
      if (!contractId) return [];
      
      const { data, error } = await supabase
        .from("contract_machines")
        .select(`
          *,
          machine:machines(
            id,
            brand,
            model,
            serial_number,
            current_counter_bw,
            current_counter_color,
            installation_date,
            machine_type,
            installation_address,
            installation_city,
            acronis_agent_id
          )
        `)
        .eq("contract_id", contractId)
        .order("is_primary", { ascending: false })
        .order("start_date", { ascending: true });

      if (error) throw error;
      return data as ContractMachine[];
    },
    enabled: !!contractId,
  });
}

export function useActiveContractMachines(contractId: string | undefined) {
  const { data: allMachines, ...rest } = useContractMachines(contractId);
  
  const activeMachines = allMachines?.filter(m => !m.end_date) || [];
  const historyMachines = allMachines?.filter(m => !!m.end_date) || [];
  
  return {
    ...rest,
    data: allMachines,
    activeMachines,
    historyMachines,
  };
}

export function useAddContractMachine() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateContractMachineData) => {
      // If setting as primary, unset other primaries first
      if (data.is_primary) {
        await supabase
          .from("contract_machines")
          .update({ is_primary: false })
          .eq("contract_id", data.contract_id)
          .is("end_date", null);
      }

      const { data: result, error } = await supabase
        .from("contract_machines")
        .insert({
          ...data,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["contract-machines", variables.contract_id] });
      toast.success("Macchina aggiunta al contratto");
    },
    onError: (error) => {
      console.error("Error adding machine:", error);
      toast.error("Errore nell'aggiunta della macchina");
    },
  });
}

export function useUpdateContractMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<ContractMachine> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("contract_machines")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-machines", data.contract_id] });
      toast.success("Macchina aggiornata");
    },
    onError: (error) => {
      console.error("Error updating machine:", error);
      toast.error("Errore nell'aggiornamento");
    },
  });
}

export function useRemoveContractMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, contractId, reason }: { id: string; contractId: string; reason?: string }) => {
      const { error } = await supabase
        .from("contract_machines")
        .update({ 
          end_date: new Date().toISOString().split('T')[0],
          replacement_reason: reason || "Rimossa dal contratto"
        })
        .eq("id", id);

      if (error) throw error;
      return { id, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-machines", data.contractId] });
      toast.success("Macchina rimossa dal contratto");
    },
    onError: (error) => {
      console.error("Error removing machine:", error);
      toast.error("Errore nella rimozione");
    },
  });
}

export function useReplaceMachine() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      oldMachineId,
      newMachineData,
      replacementReason,
    }: {
      oldMachineId: string;
      newMachineData: CreateContractMachineData;
      replacementReason: string;
    }) => {
      // Close old machine
      const { error: closeError } = await supabase
        .from("contract_machines")
        .update({
          end_date: newMachineData.start_date,
          replacement_reason: replacementReason,
        })
        .eq("id", oldMachineId);

      if (closeError) throw closeError;

      // Get old machine to check if it was primary
      const { data: oldMachine } = await supabase
        .from("contract_machines")
        .select("is_primary")
        .eq("id", oldMachineId)
        .single();

      // Add new machine
      const { data: result, error: addError } = await supabase
        .from("contract_machines")
        .insert({
          ...newMachineData,
          is_primary: oldMachine?.is_primary || false,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (addError) throw addError;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["contract-machines", variables.newMachineData.contract_id] });
      toast.success("Macchina sostituita con successo");
    },
    onError: (error) => {
      console.error("Error replacing machine:", error);
      toast.error("Errore nella sostituzione");
    },
  });
}

export function useSetPrimaryMachine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, contractId }: { id: string; contractId: string }) => {
      // Unset all primaries
      await supabase
        .from("contract_machines")
        .update({ is_primary: false })
        .eq("contract_id", contractId);

      // Set new primary
      const { error } = await supabase
        .from("contract_machines")
        .update({ is_primary: true })
        .eq("id", id);

      if (error) throw error;
      return { id, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-machines", data.contractId] });
      toast.success("Macchina impostata come primaria");
    },
    onError: (error) => {
      console.error("Error setting primary:", error);
      toast.error("Errore nell'impostazione");
    },
  });
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type MachineAccessory = {
  id: string;
  machine_id: string;
  company_id: string;
  description: string | null;
  code: string | null;
  brand: string | null;
  serial_number: string | null;
  category: string;
  purchase_cost: number | null;
  installation_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type MachineAccessoryInsert = {
  machine_id: string;
  company_id: string;
  description?: string | null;
  code?: string | null;
  brand?: string | null;
  serial_number?: string | null;
  category?: string;
  purchase_cost?: number | null;
  installation_date?: string | null;
  status?: string;
  notes?: string | null;
};

export function useMachineAccessories(machineId: string | null, includeRemoved = false) {
  return useQuery({
    queryKey: ["machine-accessories", machineId, includeRemoved],
    queryFn: async () => {
      if (!machineId) return [];
      let query = supabase
        .from("machine_accessories")
        .select("*")
        .eq("machine_id", machineId)
        .order("created_at", { ascending: false });

      if (!includeRemoved) {
        query = query.neq("status", "rimosso");
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as MachineAccessory[];
    },
    enabled: !!machineId,
  });
}

export function useCreateMachineAccessory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (accessory: MachineAccessoryInsert) => {
      const { data, error } = await supabase
        .from("machine_accessories")
        .insert(accessory)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["machine-accessories", data.machine_id] });
      toast.success("Optional aggiunto con successo");
    },
    onError: () => {
      toast.error("Errore nell'aggiunta dell'optional");
    },
  });
}

export function useUpdateMachineAccessory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<MachineAccessory> & { id: string }) => {
      const { data, error } = await supabase
        .from("machine_accessories")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["machine-accessories", data.machine_id] });
      toast.success("Optional aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento dell'optional");
    },
  });
}

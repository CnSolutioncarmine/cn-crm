import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface TicketDeviceConfig {
  id: string;
  ticket_id: string | null;
  machine_id: string | null;
  company_id: string | null;
  device_default_user: string | null;
  device_default_password: string | null;
  device_changed_user: string | null;
  device_changed_password: string | null;
  pc_name: string | null;
  pc_username: string | null;
  pc_ip: string | null;
  driver_installed: string | null;
  mps_installed: boolean;
  mps_pc_name: string | null;
  scan_protocol: string | null;
  shared_folder_name: string | null;
  shared_folder_path: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useTicketDeviceConfigs(ticketId: string | null | undefined) {
  const queryKey = ["ticket-device-configs", ticketId];

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from("ticket_device_configs")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as TicketDeviceConfig[];
    },
    enabled: !!ticketId,
  });

  return query;
}

export function useMachineDeviceConfigs(machineId: string | null | undefined) {
  return useQuery({
    queryKey: ["machine-device-configs", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from("ticket_device_configs")
        .select("*")
        .eq("machine_id", machineId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as TicketDeviceConfig[];
    },
    enabled: !!machineId,
  });
}

export function useUpsertDeviceConfig() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (config: Partial<TicketDeviceConfig> & { ticket_id?: string | null }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      const payload = { ...config, company_id: currentCompany.id };
      if (config.id) {
        const { id, ...rest } = payload;
        const { data, error } = await supabase
          .from("ticket_device_configs")
          .update(rest)
          .eq("id", id!)
          .select()
          .single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from("ticket_device_configs")
          .insert(payload as any)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ticket-device-configs", data.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["machine-device-configs", data.machine_id] });
      toast.success("Configurazione salvata");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteDeviceConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (config: TicketDeviceConfig) => {
      const { error } = await supabase
        .from("ticket_device_configs")
        .delete()
        .eq("id", config.id);
      if (error) throw error;
      return config;
    },
    onSuccess: (config) => {
      queryClient.invalidateQueries({ queryKey: ["ticket-device-configs", config.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["machine-device-configs", config.machine_id] });
      toast.success("Configurazione eliminata");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

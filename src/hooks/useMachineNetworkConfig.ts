import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface MachineNetworkConfig {
  id: string;
  machine_id: string;
  company_id: string | null;
  wan_ip: string | null;
  lan_ip: string | null;
  gateway: string | null;
  dns_primary: string | null;
  dns_secondary: string | null;
  firmware_version: string | null;
  vpn_config: any;
  remote_access_type: string | null;
  remote_access_details: string | null;
  device_default_user: string | null;
  device_default_password: string | null;
  device_changed_user: string | null;
  device_changed_password: string | null;
  created_at: string;
  updated_at: string;
}

export function useMachineNetworkConfig(machineId: string | null) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['machine-network-config', machineId];

  const { data: config, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!machineId) return null;
      const { data, error } = await supabase
        .from('machine_network_config')
        .select('*')
        .eq('machine_id', machineId)
        .maybeSingle();
      if (error) throw error;
      return data as MachineNetworkConfig | null;
    },
    enabled: !!machineId,
  });

  const upsertMutation = useMutation({
    mutationFn: async (values: Partial<MachineNetworkConfig>) => {
      const payload = { ...values, machine_id: machineId!, company_id: currentCompany?.id, updated_at: new Date().toISOString() };
      if (config?.id) {
        const { data, error } = await supabase.from('machine_network_config').update(payload).eq('id', config.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase.from('machine_network_config').insert(payload).select().single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Configurazione rete salvata');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return { config, isLoading, saveConfig: upsertMutation.mutate, isSaving: upsertMutation.isPending };
}

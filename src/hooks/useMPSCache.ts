import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface MPSDeviceCache {
  id: string;
  company_id: string;
  mps_device_id: string;
  serial_number: string | null;
  machine_id: string | null;
  customer_description: string | null;
  office_description: string | null;
  product_brand: string | null;
  product_model: string | null;
  is_offline: boolean;
  last_update: string | null;
  installation_date: string | null;
  counter_mono: number | null;
  counter_color: number | null;
  monthly_mono_volume: number | null;
  monthly_color_volume: number | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  maintenance_kit_black: number | null;
  maintenance_kit_color: number | null;
  drum_black: number | null;
  drum_cyan: number | null;
  drum_magenta: number | null;
  drum_yellow: number | null;
  fuser_unit: number | null;
  transfer_belt: number | null;
  transfer_roller: number | null;
  waste_toner: number | null;
  ip_address: string | null;
  gateway: string | null;
  subnet_mask: string | null;
  mac_address: string | null;
  host_name: string | null;
  device_status: string | null;
  device_status_description: string | null;
  panel_message: string | null;
  last_error_message: string | null;
  alerts_data: any[];
  cached_at: string;
}

export function useMPSDeviceCache(mpsDeviceId: string | null) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["mps-device-cache", mpsDeviceId],
    queryFn: async () => {
      if (!mpsDeviceId || !currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .eq("company_id", currentCompany.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as MPSDeviceCache | null;
    },
    enabled: !!mpsDeviceId && !!currentCompany?.id,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

export function useMPSDeviceCacheByMachine(machineId: string | null) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["mps-device-cache-by-machine", machineId],
    queryFn: async () => {
      if (!machineId || !currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .eq("machine_id", machineId)
        .eq("company_id", currentCompany.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as MPSDeviceCache | null;
    },
    enabled: !!machineId && !!currentCompany?.id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useAllMPSDevicesCache() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["mps-devices-cache", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("mps_device_cache")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("cached_at", { ascending: false });
      
      if (error) throw error;
      return data as MPSDeviceCache[];
    },
    enabled: !!currentCompany?.id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useTriggerMPSSync() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("mps-sync-cache", {
        body: { action: "sync", company_id: currentCompany?.id },
      });
      
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      
      return data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["mps-device-cache"] });
      queryClient.invalidateQueries({ queryKey: ["mps-devices-cache"] });
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success(`Sync completato: ${data.devices_synced} dispositivi, ${data.readings_created} letture`);
    },
    onError: (error) => {
      toast.error(`Errore sync: ${error.message}`);
    },
  });
}

export function useLastMPSSyncLog() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["mps-sync-log", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from("mps_sync_log")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}

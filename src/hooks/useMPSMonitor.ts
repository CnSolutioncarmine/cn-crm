import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface MPSDevice {
  id: string;
  serialNumber: string;
  model: string;
  customerName: string;
  location: string;
  status: string;
  lastSeen: string;
}

interface MPSSupply {
  name: string;
  color: string;
  level: number;
  status: string;
}

interface MPSCounter {
  name: string;
  value: number;
  type: string;
}

async function callMPSMonitor(action: string, params?: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("mps-monitor", {
    body: { action, params },
  });

  if (error) throw error;
  if (!data.success) throw new Error(data.error);
  
  return data.data;
}

export function useMPSDevices() {
  return useQuery({
    queryKey: ["mps-devices"],
    queryFn: () => callMPSMonitor("getDevices"),
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
}

export function useMPSDeviceDetails(deviceId: string | null) {
  return useQuery({
    queryKey: ["mps-device", deviceId],
    queryFn: () => callMPSMonitor("getDeviceDetails", { deviceId }),
    enabled: !!deviceId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSSupplies(deviceId: string | null) {
  return useQuery({
    queryKey: ["mps-supplies", deviceId],
    queryFn: () => callMPSMonitor("getSupplies", { deviceId }),
    enabled: !!deviceId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSCounters(deviceId: string | null) {
  return useQuery({
    queryKey: ["mps-counters", deviceId],
    queryFn: () => callMPSMonitor("getCounters", { deviceId }),
    enabled: !!deviceId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSAlerts() {
  return useQuery({
    queryKey: ["mps-alerts"],
    queryFn: () => callMPSMonitor("getAlerts"),
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSLowSupplies() {
  return useQuery({
    queryKey: ["mps-low-supplies"],
    queryFn: () => callMPSMonitor("getLowSupplies"),
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSDeliveries() {
  return useQuery({
    queryKey: ["mps-deliveries"],
    queryFn: () => callMPSMonitor("getDeliveries"),
    staleTime: 2 * 60 * 1000,
  });
}

export function useMPSSpareStock() {
  return useQuery({
    queryKey: ["mps-spare-stock"],
    queryFn: () => callMPSMonitor("getSpareStock"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSearchMPSDevices() {
  return useMutation({
    mutationFn: (query: string) => callMPSMonitor("searchDevices", { query }),
  });
}

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAllMPSDevicesCache } from "./useMPSCache";

export interface FleetStats {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  criticalToner: number; // < 10%
  lowToner: number; // < 20%
  totalPagesMono: number;
  totalPagesColor: number;
  totalPages: number;
  avgTonerLevel: number;
  devicesByClient: Record<string, number>;
  devicesByModel: Record<string, number>;
  devicesByStatus: Record<string, number>;
}

export interface FleetDevice {
  id: string;
  mps_device_id: string;
  serial_number: string | null;
  machine_id: string | null;
  customer_description: string | null;
  office_description: string | null;
  product_brand: string | null;
  product_model: string | null;
  is_offline: boolean;
  counter_mono: number | null;
  counter_color: number | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  last_update: string | null;
  ip_address: string | null;
  device_status: string | null;
  device_status_description: string | null;
  panel_message: string | null;
  last_error_message: string | null;
  latitude?: number | null;
  longitude?: number | null;
  client_name?: string;
  client_id?: string;
  address?: string;
}

export function useMPSFleetStats() {
  const { data: devices, isLoading, error } = useAllMPSDevicesCache();

  const stats: FleetStats = {
    totalDevices: 0,
    onlineDevices: 0,
    offlineDevices: 0,
    criticalToner: 0,
    lowToner: 0,
    totalPagesMono: 0,
    totalPagesColor: 0,
    totalPages: 0,
    avgTonerLevel: 0,
    devicesByClient: {},
    devicesByModel: {},
    devicesByStatus: {},
  };

  if (devices && devices.length > 0) {
    stats.totalDevices = devices.length;
    
    let totalTonerLevels = 0;
    let tonerCount = 0;

    devices.forEach((device) => {
      // Online/Offline
      if (device.is_offline) {
        stats.offlineDevices++;
      } else {
        stats.onlineDevices++;
      }

      // Toner levels
      const tonerLevels = [
        device.toner_black,
        device.toner_cyan,
        device.toner_magenta,
        device.toner_yellow,
      ].filter((l) => l !== null) as number[];

      if (tonerLevels.length > 0) {
        const minToner = Math.min(...tonerLevels);
        if (minToner < 10) {
          stats.criticalToner++;
        } else if (minToner < 20) {
          stats.lowToner++;
        }
        tonerLevels.forEach((l) => {
          totalTonerLevels += l;
          tonerCount++;
        });
      }

      // Counters
      stats.totalPagesMono += device.counter_mono || 0;
      stats.totalPagesColor += device.counter_color || 0;

      // By client
      const clientName = device.customer_description || "Sconosciuto";
      stats.devicesByClient[clientName] = (stats.devicesByClient[clientName] || 0) + 1;

      // By model
      const model = device.product_model || "Sconosciuto";
      stats.devicesByModel[model] = (stats.devicesByModel[model] || 0) + 1;

      // By status
      const status = device.is_offline ? "Offline" : "Online";
      stats.devicesByStatus[status] = (stats.devicesByStatus[status] || 0) + 1;
    });

    stats.totalPages = stats.totalPagesMono + stats.totalPagesColor;
    stats.avgTonerLevel = tonerCount > 0 ? Math.round(totalTonerLevels / tonerCount) : 0;
  }

  return { stats, devices, isLoading, error };
}

export function useMPSFleetDevicesWithLocation() {
  const { currentCompany } = useCompanyContext();
  const { data: cacheDevices, isLoading: cacheLoading } = useAllMPSDevicesCache();

  const { data: machinesWithLocation, isLoading: machinesLoading } = useQuery({
    queryKey: ["machines-with-location", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("machines")
        .select(`
          id,
          mps_device_id,
          latitude,
          longitude,
          installation_address,
          installation_city,
          installation_province,
          clients (
            id,
            company_name,
            installation_address
          )
        `)
        .eq("company_id", currentCompany.id)
        .not("mps_device_id", "is", null);

      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });

  // Merge cache data with machine location data
  const fleetDevices: FleetDevice[] = (cacheDevices || []).map((cache) => {
    const machine = machinesWithLocation?.find(
      (m) => m.mps_device_id === cache.mps_device_id
    );

    // Build address from machine or client data
    const address = machine?.installation_address 
      ? `${machine.installation_address}${machine.installation_city ? `, ${machine.installation_city}` : ''}${machine.installation_province ? ` (${machine.installation_province})` : ''}`
      : machine?.clients?.installation_address || cache.office_description;

    return {
      id: cache.id,
      mps_device_id: cache.mps_device_id,
      serial_number: cache.serial_number,
      machine_id: cache.machine_id || machine?.id,
      customer_description: cache.customer_description,
      office_description: cache.office_description,
      product_brand: cache.product_brand,
      product_model: cache.product_model,
      is_offline: cache.is_offline,
      counter_mono: cache.counter_mono,
      counter_color: cache.counter_color,
      toner_black: cache.toner_black,
      toner_cyan: cache.toner_cyan,
      toner_magenta: cache.toner_magenta,
      toner_yellow: cache.toner_yellow,
      last_update: cache.last_update,
      ip_address: cache.ip_address,
      device_status: cache.device_status,
      device_status_description: cache.device_status_description,
      panel_message: cache.panel_message,
      last_error_message: cache.last_error_message,
      latitude: machine?.latitude ?? null,
      longitude: machine?.longitude ?? null,
      address: address,
      client_name: machine?.clients?.company_name,
      client_id: machine?.clients?.id,
    };
  });

  return {
    devices: fleetDevices,
    isLoading: cacheLoading || machinesLoading,
  };
}

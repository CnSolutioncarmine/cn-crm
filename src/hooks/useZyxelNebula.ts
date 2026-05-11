import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

async function nebulaApi(endpoint: string, method = 'GET', payload?: any, queryParams?: Record<string, string>) {
  const { data, error } = await supabase.functions.invoke('zyxel-nebula-proxy', {
    body: { endpoint, method, payload, queryParams },
  });
  if (error) throw new Error(error.message || 'Nebula API error');
  return data;
}

// Organizations
export function useNebulaOrganizations() {
  return useQuery({
    queryKey: ['nebula', 'organizations'],
    queryFn: () => nebulaApi('/v1/nebula/organizations'),
    staleTime: 5 * 60 * 1000,
  });
}

// Sites for an org
export function useNebulaSites(orgId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'sites', orgId],
    queryFn: () => nebulaApi(`/v1/nebula/organizations/${orgId}/sites`),
    enabled: !!orgId,
    staleTime: 5 * 60 * 1000,
  });
}

// Devices for an org
export function useNebulaDevices(orgId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'devices', orgId],
    queryFn: () => nebulaApi(`/v1/nebula/organizations/${orgId}/sites/devices`),
    enabled: !!orgId,
    staleTime: 2 * 60 * 1000,
  });
}

// Devices online by type for a site
export function useNebulaDevicesOnline(siteId: string | null, type: 'AP' | 'SW' | 'GW' = 'GW') {
  return useQuery({
    queryKey: ['nebula', 'devices-online', siteId, type],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/devices/online`, 'GET', undefined, { type }),
    enabled: !!siteId,
    staleTime: 60 * 1000,
  });
}

// Firmware status
export function useNebulaFirmwareStatus(orgId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'firmware', orgId],
    queryFn: () => nebulaApi(`/v1/nebula/organizations/${orgId}/firmware-status`),
    enabled: !!orgId,
    staleTime: 10 * 60 * 1000,
  });
}

// Gateway system status
export function useNebulaGatewayStatus(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'gw-status', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/${devId}/system-status`),
    enabled: !!siteId && !!devId,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

// Gateway port status
export function useNebulaGatewayPorts(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'gw-ports', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/${devId}/ports-status`),
    enabled: !!siteId && !!devId,
    staleTime: 30 * 1000,
  });
}

// Gateway traffic usage
export function useNebulaGatewayTraffic(siteId: string | null, devId: string | null, period: '2h' | '1d' | '7d' = '1d') {
  return useQuery({
    queryKey: ['nebula', 'gw-traffic', siteId, devId, period],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/${devId}/traffic-usage`, 'GET', undefined, { period }),
    enabled: !!siteId && !!devId,
    staleTime: 60 * 1000,
  });
}

// Gateway event logs
export function useNebulaGatewayLogs(siteId: string | null, startMs: number, endMs: number) {
  return useQuery({
    queryKey: ['nebula', 'gw-logs', siteId, startMs, endMs],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/event-logs`, 'POST', {
      startTimestamp: startMs,
      endTimestamp: endMs,
    }),
    enabled: !!siteId && startMs > 0,
    staleTime: 30 * 1000,
  });
}

// Firewall NAT settings
export function useNebulaFirewallNat(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'fw-nat', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/${devId}/nat-settings`),
    enabled: !!siteId && !!devId,
    staleTime: 5 * 60 * 1000,
  });
}

// Firewall interface settings
export function useNebulaFirewallInterfaces(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'fw-interfaces', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/gw/${devId}/interface-settings`),
    enabled: !!siteId && !!devId,
    staleTime: 5 * 60 * 1000,
  });
}

// Switch port status
export function useNebulaSwitchPorts(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'sw-ports', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/sw/${devId}/ports-status`),
    enabled: !!siteId && !!devId,
    staleTime: 30 * 1000,
  });
}

// Switch event logs
export function useNebulaSwitchLogs(siteId: string | null, devId: string | null, startMs: number, endMs: number) {
  return useQuery({
    queryKey: ['nebula', 'sw-logs', siteId, devId, startMs, endMs],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/sw/${devId}/event-logs`, 'POST', {
      startTimestamp: startMs,
      endTimestamp: endMs,
    }),
    enabled: !!siteId && !!devId && startMs > 0,
    staleTime: 30 * 1000,
  });
}

// AP IP status
export function useNebulaApStatus(siteId: string | null, devId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'ap-status', siteId, devId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/ap/${devId}/ip-status`),
    enabled: !!siteId && !!devId,
    staleTime: 60 * 1000,
  });
}

// VPN status
export function useNebulaSiteVpn(siteId: string | null) {
  return useQuery({
    queryKey: ['nebula', 'vpn', siteId],
    queryFn: () => nebulaApi(`/v1/nebula/${siteId}/vpn-status`),
    enabled: !!siteId,
    staleTime: 60 * 1000,
  });
}

// Reboot device
export function useNebulaReboot() {
  return useMutation({
    mutationFn: ({ siteId, devId }: { siteId: string; devId: string }) =>
      nebulaApi(`/v1/nebula/${siteId}/reboot`, 'POST', { devId }),
  });
}

// Ping device
export function useNebulaPing() {
  return useMutation({
    mutationFn: ({ siteId, target }: { siteId: string; target: string }) =>
      nebulaApi(`/v1/nebula/${siteId}/ping`, 'POST', { target }),
  });
}

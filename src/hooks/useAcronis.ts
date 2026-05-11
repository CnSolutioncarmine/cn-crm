import { useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AcronisAgent {
  id: string;
  hostname?: string;
  name?: string;
  online?: boolean;
  version?: string;
  platform?: { os?: string };
  enabled?: boolean;
  [key: string]: unknown;
}

async function acronisInvoke(action: string, extra?: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("acronis-proxy", {
    body: { action, ...extra },
  });
  if (error) throw error;
  if (!data.success) throw new Error(data.error || "Acronis request failed");
  return data.data;
}

export function useAcronisAgents(enabled = true) {
  return useQuery({
    queryKey: ["acronis-agents"],
    queryFn: () => acronisInvoke("get-agents"),
    enabled,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisAlerts(enabled = true) {
  return useQuery({
    queryKey: ["acronis-alerts"],
    queryFn: () => acronisInvoke("get-alerts"),
    enabled,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisResourceStatus(agentId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-resource-status", agentId],
    queryFn: () => acronisInvoke("get-resource-status", { agentId }),
    enabled: !!agentId,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisActivities(agentId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-activities", agentId],
    queryFn: async () => {
      try {
        return await acronisInvoke("get-agent-activities", { agentId });
      } catch (error) {
        console.error("Acronis activities fetch error:", error);
        return { items: [] };
      }
    },
    enabled: !!agentId,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisResources(agentId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-resources", agentId],
    queryFn: () => acronisInvoke("get-resources", { agentId }),
    enabled: !!agentId,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisResourceDetails(resourceId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-resource-details", resourceId],
    queryFn: () => acronisInvoke("get-resource-attributes", { resourceId }),
    enabled: !!resourceId,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisHardwareInventory(agentId: string | undefined) {
  const { data: resourcesData } = useAcronisResources(agentId);
  const resourceId = useMemo(() => {
    if (!resourcesData) return undefined;
    const items = (resourcesData as any)?.items || (Array.isArray(resourcesData) ? resourcesData : []);
    return items[0]?.id;
  }, [resourcesData]);
  
  const { data: resourceDetails, isLoading } = useAcronisResourceDetails(resourceId);
  
  return {
    data: resourceDetails ? parseHardwareInventory(resourceDetails) : null,
    isLoading,
    raw: resourceDetails,
  };
}

export function useAcronisNetworkDevices(agentId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-network-devices", agentId],
    queryFn: async () => {
      const result = await acronisInvoke("get-network-devices", { agentId });
      return result;
    },
    enabled: !!agentId,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisProtectionPlans(resourceId: string | undefined) {
  return useQuery({
    queryKey: ["acronis-protection-plans", resourceId],
    queryFn: () => acronisInvoke("get-protection-plans", { resourceId }),
    enabled: !!resourceId,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useAcronisGenerateToken() {
  return useMutation({
    mutationFn: (tenantId: string) => acronisInvoke("generate-registration-token", { tenantId }),
  });
}

export function useAcronisRunBackup() {
  return useMutation({
    mutationFn: ({ resourceId, policyId }: { resourceId: string; policyId: string }) =>
      acronisInvoke("run-backup", { resourceId, policyId }),
  });
}

export function useTestAcronisConnection() {
  return useMutation({
    mutationFn: () => acronisInvoke("test-connection"),
  });
}

/**
 * Extract agent list from API response (handles both array and { items: [] } shapes).
 */
export function getAgentsList(agentsData: unknown): AcronisAgent[] {
  if (!agentsData) return [];
  const items = (agentsData as any)?.items || agentsData;
  return Array.isArray(items) ? items : [];
}

/**
 * Match Acronis agents to a machine.
 * Priority: 1) acronis_agent_id direct match, 2) hostname/serial fallback.
 */
export function matchAgentToMachine(
  agents: AcronisAgent[] | undefined,
  serialNumber: string | undefined,
  hostname?: string,
  acronisAgentId?: string | null
): AcronisAgent | undefined {
  if (!agents || !Array.isArray(agents)) return undefined;
  const items = (agents as any)?.items || agents;
  if (!Array.isArray(items)) return undefined;

  // Priority 1: Direct ID match
  if (acronisAgentId) {
    const directMatch = items.find((agent: AcronisAgent) => agent.id === acronisAgentId);
    if (directMatch) return directMatch;
  }

  // Priority 2: hostname/serial fallback
  const serial = serialNumber?.toLowerCase();
  const host = hostname?.toLowerCase();

  return items.find((agent: AcronisAgent) => {
    const agentHost = (agent.hostname || agent.name || "").toLowerCase();
    if (host && agentHost && agentHost.includes(host)) return true;
    if (serial && agentHost && agentHost.includes(serial)) return true;
    return false;
  });
}

/**
 * Parse resource statuses into a simple backup status object.
 */
export function parseResourceStatus(data: unknown) {
  if (!data) return null;
  const items = (data as any)?.items || (Array.isArray(data) ? data : []);
  if (!Array.isArray(items) || items.length === 0) return null;

  // Find the most recent resource status
  const resource = items[0];
  const protection = resource?.protection || {};
  const backup = protection?.backup || resource?.backup || {};
  const antimalware = protection?.antimalware || resource?.antimalware || {};

  return {
    lastBackupStatus: backup?.status || backup?.last_backup_status || null,
    lastBackupTime: backup?.last_backup_time || backup?.lastBackupTime || backup?.updated_at || null,
    lastBackupSize: backup?.last_backup_size || backup?.size || null,
    nextBackupTime: backup?.next_backup_time || backup?.nextBackupTime || null,
    planName: resource?.plan?.name || protection?.plan?.name || backup?.plan_name || null,
    antimalwareStatus: antimalware?.status || null,
    lastScanTime: antimalware?.last_scan_time || antimalware?.lastScanTime || null,
    threatsDetected: antimalware?.threats_detected ?? antimalware?.threatsDetected ?? null,
    raw: resource,
  };
}

/**
 * Parse activities/tasks into a simple list.
 */
export function parseActivities(data: unknown) {
  if (!data) return [];
  const items = (data as any)?.items || (Array.isArray(data) ? data : []);
  if (!Array.isArray(items)) return [];

  return items.map((task: any) => ({
    id: task.id,
    type: task.type || task.taskType || task.title || 'unknown',
    title: task.title || task.type || task.taskType || '—',
    status: task.state || task.status || 'unknown',
    startedAt: task.startedAt || task.started_at || task.createdAt || null,
    completedAt: task.completedAt || task.completed_at || task.finishedAt || null,
    duration: task.duration || null,
    resultCode: task.resultCode || task.result_code || null,
    raw: task,
  }));
}

/**
 * Parse hardware inventory from Acronis resource attributes response.
 * The response is { items: [ { name: "hwi"|"agent"|"default"|"cyberfit", kvs: [...], details: {...} }, ... ] }
 */
export function parseHardwareInventory(data: unknown) {
  if (!data) return null;
  const r = data as any;
  const items: any[] = r?.items || (Array.isArray(r) ? r : []);
  if (items.length === 0) return null;

  // Helper: find a namespace group
  const ns = (name: string) => items.find((i: any) => i.name === name);
  // Helper: get KV value from a namespace
  const kv = (namespace: string, key: string) => {
    const group = ns(namespace);
    if (!group?.kvs) return undefined;
    const entry = group.kvs.find((k: any) => k.key === key);
    return entry?.value;
  };

  // HWI namespace
  const hwi = ns('hwi');
  const hwiDetails = hwi?.details || {};
  const rams: any[] = hwiDetails?.rams || [];
  const networkAdapters: any[] = hwiDetails?.networkAdapters || [];
  const sysInfo = hwiDetails?.systemInfo || {};
  const osInfo = sysInfo?.OSInfo || {};

  // Agent namespace
  const memorySizeStr = kv('agent', 'memory_size');
  const memoryBytes = memorySizeStr ? parseInt(memorySizeStr, 10) : null;
  const totalRamFromSlots = rams.reduce((sum: number, r: any) => sum + (r.capacity || 0), 0);
  const effectiveMemory = totalRamFromSlots || memoryBytes;

  // CPU info from kvs
  const cpuValue = kv('hwi', 'cpu');
  const cpuModel = Array.isArray(cpuValue) && cpuValue.length > 0 ? cpuValue[0] : (typeof cpuValue === 'string' ? cpuValue : null);
  const cores = kv('hwi', 'cores');

  // Disk info
  const diskSizeStr = kv('hwi', 'disk_size');
  const usedDiskStr = kv('hwi', 'used_disk_size');
  const diskSize = diskSizeStr ? parseInt(String(diskSizeStr).replace(/"/g, ''), 10) : null;
  const usedDisk = usedDiskStr ? parseInt(String(usedDiskStr).replace(/"/g, ''), 10) : null;

  // OS from agent namespace
  const osFamily = kv('agent', 'os_family');
  const osBuild = kv('agent', 'os_build_number');
  const osVersionMajor = kv('agent', 'os_version_major');
  const osVersionMinor = kv('agent', 'os_version_minor');
  const winReleaseId = kv('hwi', 'win_release_id');
  const architecture = kv('default', 'architecture');

  // Default namespace
  const ip = kv('default', 'ip') || kv('agent', 'ip_addresses');
  const hostname = kv('default', 'name') || kv('agent', 'name');

  // CyberFit score — try multiple locations
  const cyberFitGroup = ns('cyberfit');
  const cyberFitKvs = cyberFitGroup?.kvs || [];
  const cyberFitDetails = cyberFitGroup?.details;
  
  // Score value from kvs
  const cyberFitScoreRaw = kv('cyberfit', 'cyberfit_score_value');
  
  // Metrics: could be in kvs as JSON string, or in details array
  let cyberFitMetrics: any = null;
  
  // Try kvs first
  const metricsKv = cyberFitKvs.find((k: any) => k.key === 'cyberfit_score_metrics');
  if (metricsKv?.value) {
    try {
      cyberFitMetrics = typeof metricsKv.value === 'string' ? JSON.parse(metricsKv.value) : metricsKv.value;
    } catch { cyberFitMetrics = metricsKv.value; }
  }
  
  // Fallback: try details
  if (!cyberFitMetrics && Array.isArray(cyberFitDetails)) {
    const metricsEntry = cyberFitDetails.find((d: any) => d.key === 'cyberfit_score_metrics');
    if (metricsEntry?.value) {
      try {
        cyberFitMetrics = typeof metricsEntry.value === 'string' ? JSON.parse(metricsEntry.value) : metricsEntry.value;
      } catch { cyberFitMetrics = metricsEntry.value; }
    }
  }
  
  // Also try: details might be the metrics object itself
  if (!cyberFitMetrics && cyberFitDetails && typeof cyberFitDetails === 'object' && !Array.isArray(cyberFitDetails)) {
    cyberFitMetrics = cyberFitDetails;
  }
  
  // Log for debugging
  console.log('[Acronis] CyberFit namespace:', JSON.stringify(cyberFitGroup, null, 2)?.substring(0, 2000));

  // Build OS display name
  let osName = osFamily || osInfo?.family || null;
  if (osName && osInfo?.manufacturer) {
    osName = `${osInfo.manufacturer} ${osName}`;
  }
  if (osName && osInfo?.releaseId) {
    osName += ` ${osInfo.releaseId}`;
  }

  return {
    cpu: {
      model: cpuModel,
      cores: cores || null,
      frequency: null,
    },
    ram: {
      totalBytes: effectiveMemory,
      totalGB: effectiveMemory ? Math.round((effectiveMemory / (1024 ** 3)) * 10) / 10 : null,
      slots: rams.map((r: any) => ({
        name: r.name || r.deviceLocator,
        capacity: r.capacity,
        capacityGB: r.capacity ? Math.round((r.capacity / (1024 ** 3)) * 10) / 10 : null,
        manufacturer: r.manufacturer,
      })),
    },
    disks: diskSize && diskSize > 0 ? [{
      name: null,
      type: null,
      totalBytes: diskSize,
      freeBytes: diskSize && usedDisk ? diskSize - usedDisk : null,
      totalGB: Math.round((diskSize / (1024 ** 3)) * 10) / 10,
      freeGB: diskSize && usedDisk ? Math.round(((diskSize - usedDisk) / (1024 ** 3)) * 10) / 10 : null,
    }] : [],
    os: {
      name: osName,
      version: osVersionMajor ? `${osVersionMajor}.${osVersionMinor || '0'}` : winReleaseId || null,
      build: osBuild || null,
      architecture: architecture || null,
    },
    network: networkAdapters.map((n: any) => ({
      name: n.name || n.model || null,
      ip: ip || null,
      mac: n.macAddress || null,
      manufacturer: n.manufacturer || null,
      type: n.type || null,
    })),
    hostname: hostname || null,
    cyberFitScore: cyberFitScoreRaw ? parseInt(String(cyberFitScoreRaw), 10) : null,
    cyberFitMaxScore: (() => {
      if (cyberFitMetrics && typeof cyberFitMetrics === 'object' && !Array.isArray(cyberFitMetrics)) {
        const total = Object.values(cyberFitMetrics as Record<string, any>).reduce((sum: number, v: any) => sum + (v?.max ?? 0), 0);
        return total > 0 ? total : 850;
      }
      return 850;
    })() as number,
    cyberFitMetrics,
    cyberFitRaw: cyberFitGroup,
    raw: r,
  };
}

/**
 * Calculate a 0-100 protection score based on agent status, backup, antimalware, and alerts.
 */
export function calculateProtectionScore(
  agent: AcronisAgent | undefined,
  backupStatus: ReturnType<typeof parseResourceStatus>,
  alerts: any[] | undefined
): { score: number; label: string; color: string; checks: { label: string; ok: boolean }[] } {
  if (!agent) return { score: 0, label: "N/D", color: "text-muted-foreground", checks: [] };

  const checks: { label: string; ok: boolean }[] = [];
  let total = 0;

  // Agent online (25 pts)
  const agentOnline = !!agent.online;
  checks.push({ label: "Agente online", ok: agentOnline });
  if (agentOnline) total += 25;

  // Agent enabled (10 pts)
  const agentEnabled = agent.enabled !== false;
  checks.push({ label: "Agente abilitato", ok: agentEnabled });
  if (agentEnabled) total += 10;

  // Backup OK (30 pts)
  const backupOk = backupStatus?.lastBackupStatus === 'ok' || backupStatus?.lastBackupStatus === 'success';
  checks.push({ label: "Backup OK", ok: !!backupOk });
  if (backupOk) total += 30;

  // Antimalware active (20 pts)
  const amOk = backupStatus?.antimalwareStatus === 'ok' || backupStatus?.antimalwareStatus === 'active';
  checks.push({ label: "Antimalware attivo", ok: !!amOk });
  if (amOk) total += 20;

  // No critical alerts (15 pts)
  const criticalAlerts = (alerts || []).filter((a: any) => {
    const sev = (a.severity || '').toLowerCase();
    return sev.includes('critical') || sev.includes('error');
  });
  const noAlerts = criticalAlerts.length === 0;
  checks.push({ label: "Nessun alert critico", ok: noAlerts });
  if (noAlerts) total += 15;

  let label: string;
  let color: string;
  if (total >= 80) { label = "Ottimo"; color = "text-emerald-600 dark:text-emerald-400"; }
  else if (total >= 50) { label = "Buono"; color = "text-amber-600 dark:text-amber-400"; }
  else { label = "Critico"; color = "text-destructive"; }

  return { score: total, label, color, checks };
}

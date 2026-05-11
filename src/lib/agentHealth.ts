export type AgentLiveStatus = "online" | "offline" | "disconnected" | "never_connected";

export interface AgentLike {
  last_heartbeat?: string | null;
  scan_interval_minutes?: number | null;
}

export function getAgentLiveStatus(agent: AgentLike | null | undefined): AgentLiveStatus {
  if (!agent || !agent.last_heartbeat) return "never_connected";
  const last = new Date(agent.last_heartbeat).getTime();
  if (Number.isNaN(last)) return "never_connected";
  const gapMin = (Date.now() - last) / 60000;
  // grace window = max(10 min, 2x scan interval)
  const grace = Math.max(10, (agent.scan_interval_minutes ?? 5) * 2);
  if (gapMin < grace) return "online";
  if (gapMin > 24 * 60) return "disconnected";
  return "offline";
}

export function formatGap(lastHeartbeat: string | null | undefined): string {
  if (!lastHeartbeat) return "Mai";
  const ms = Date.now() - new Date(lastHeartbeat).getTime();
  if (Number.isNaN(ms) || ms < 0) return "—";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "ora";
  if (min < 60) return `${min} min fa`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ${min % 60}m fa`;
  const d = Math.floor(h / 24);
  return `${d}g ${h % 24}h fa`;
}

export const STATUS_LABEL: Record<AgentLiveStatus, string> = {
  online: "Online",
  offline: "Offline",
  disconnected: "Disconnesso",
  never_connected: "Mai connesso",
};

export const STATUS_COLOR: Record<AgentLiveStatus, string> = {
  online: "bg-green-600 text-white hover:bg-green-700",
  offline: "bg-yellow-500 text-white hover:bg-yellow-600",
  disconnected: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  never_connected: "bg-muted text-muted-foreground hover:bg-muted/80",
};
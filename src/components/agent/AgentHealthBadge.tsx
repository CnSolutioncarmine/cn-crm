import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Activity, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AgentHealthBadgeProps {
  agentId: string;
  className?: string;
  compact?: boolean;
}

interface HealthData {
  agent_id: string;
  hostname: string;
  score: number;
  status: "healthy" | "warning" | "critical" | "offline";
  breakdown: {
    uptime_pct: number;
    scan_success_rate_pct: number;
    snmp_health_pct: number;
    http_health_pct: number;
    freshness_pct: number;
    heartbeats_received: number;
    heartbeats_expected: number;
    scans_total: number;
    scans_completed: number;
    avg_snmp_timeouts: number;
    avg_http_errors: number;
    last_heartbeat_minutes_ago: number | null;
  };
  computed_at: string;
}

const STATUS_LABEL: Record<HealthData["status"], string> = {
  healthy: "In salute",
  warning: "Attenzione",
  critical: "Critico",
  offline: "Offline",
};

export function AgentHealthBadge({ agentId, className, compact = false }: AgentHealthBadgeProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["agent-health-score", agentId],
    enabled: !!agentId,
    queryFn: async () => {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agent-health-score?agent_id=${encodeURIComponent(agentId)}`;
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });
      if (!res.ok) throw new Error(`Health score request failed: ${res.status}`);
      return (await res.json()) as HealthData;
    },
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (isLoading || !data) {
    return (
      <Badge variant="outline" className={cn("gap-1", className)}>
        <Loader2 className="h-3 w-3 animate-spin" />
        {!compact && "Health..."}
      </Badge>
    );
  }

  const colorClass = {
    healthy: "bg-success text-success-foreground hover:bg-success/90",
    warning: "bg-warning text-warning-foreground hover:bg-warning/90",
    critical: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
    offline: "bg-muted text-muted-foreground hover:bg-muted/80",
  }[data.status];

  const b = data.breakdown;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge className={cn("gap-1.5 cursor-help", colorClass, className)}>
            <Activity className="h-3 w-3" />
            <span className="font-mono">{data.score}</span>
            {!compact && <span>· {STATUS_LABEL[data.status]}</span>}
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <div className="space-y-1.5 text-xs">
            <div className="font-semibold mb-1">Health Score: {data.score}/100</div>
            <Row label="Uptime (24h)" value={`${b.uptime_pct}%`} detail={`${b.heartbeats_received}/${b.heartbeats_expected} heartbeat`} />
            <Row label="Scansioni OK (7g)" value={`${b.scan_success_rate_pct}%`} detail={`${b.scans_completed}/${b.scans_total}`} />
            <Row label="Salute SNMP" value={`${b.snmp_health_pct}%`} detail={`${b.avg_snmp_timeouts} timeout/scan`} />
            <Row label="Salute HTTP" value={`${b.http_health_pct}%`} detail={`${b.avg_http_errors} errori/scan`} />
            <Row
              label="Ultimo contatto"
              value={`${b.freshness_pct}%`}
              detail={b.last_heartbeat_minutes_ago !== null ? `${b.last_heartbeat_minutes_ago} min fa` : "Mai"}
            />
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function Row({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="flex justify-between items-baseline gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">
        {value}
        {detail && <span className="text-muted-foreground ml-1.5 text-[10px]">({detail})</span>}
      </span>
    </div>
  );
}

export default AgentHealthBadge;

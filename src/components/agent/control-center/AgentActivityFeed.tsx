import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { Terminal, AlertTriangle, ScanSearch, Activity } from "lucide-react";

interface FeedEvent {
  id: string;
  ts: string;
  type: "command" | "alert" | "discovery";
  title: string;
  subtitle?: string;
  severity?: string;
}

interface Props {
  agentInstanceId: string;
}

const ICONS = {
  command: Terminal,
  alert: AlertTriangle,
  discovery: ScanSearch,
};

const COLORS = {
  command: "text-blue-500 bg-blue-500/10",
  alert: "text-destructive bg-destructive/10",
  discovery: "text-primary bg-primary/10",
};

export function AgentActivityFeed({ agentInstanceId }: Props) {
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFeed = async () => {
    const [cmdRes, alertRes, devRes] = await Promise.all([
      supabase
        .from("agent_remote_commands")
        .select("id, command_type, status, created_at")
        .eq("agent_instance_id", agentInstanceId)
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("agent_alerts")
        .select("id, title, severity, created_at, message")
        .eq("agent_instance_id", agentInstanceId)
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("agent_device_changes")
        .select("id, change_type, device_brand, device_model, device_ip, created_at")
        .eq("agent_instance_id", agentInstanceId)
        .order("created_at", { ascending: false })
        .limit(15),
    ]);

    const merged: FeedEvent[] = [
      ...(cmdRes.data || []).map((c: any) => ({
        id: `c-${c.id}`,
        ts: c.created_at,
        type: "command" as const,
        title: c.command_type?.replace(/_/g, " ") || "comando",
        subtitle: c.status,
      })),
      ...(alertRes.data || []).map((a: any) => ({
        id: `a-${a.id}`,
        ts: a.created_at,
        type: "alert" as const,
        title: a.title,
        subtitle: a.message?.slice(0, 80),
        severity: a.severity,
      })),
      ...(devRes.data || []).map((d: any) => ({
        id: `d-${d.id}`,
        ts: d.created_at,
        type: "discovery" as const,
        title: `${d.change_type === "added" ? "Scoperto" : "Modificato"} ${d.device_brand || ""} ${d.device_model || ""}`.trim(),
        subtitle: d.device_ip,
      })),
    ]
      .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
      .slice(0, 30);

    setEvents(merged);
    setLoading(false);
  };

  useEffect(() => {
    fetchFeed();
    const ch = supabase
      .channel(`agent-feed-${agentInstanceId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_remote_commands", filter: `agent_instance_id=eq.${agentInstanceId}` }, fetchFeed)
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_alerts", filter: `agent_instance_id=eq.${agentInstanceId}` }, fetchFeed)
      .subscribe();
    const interval = setInterval(fetchFeed, 60000);
    return () => {
      supabase.removeChannel(ch);
      clearInterval(interval);
    };
  }, [agentInstanceId]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Attività live
          <span className="ml-auto inline-flex h-2 w-2 rounded-full bg-success animate-pulse" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[420px] pr-2">
          {loading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Caricamento…</p>
          ) : events.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Nessuna attività recente</p>
          ) : (
            <div className="space-y-2">
              {events.map((e) => {
                const Icon = ICONS[e.type];
                return (
                  <div key={e.id} className="flex items-start gap-3 p-2 rounded-md hover:bg-muted/50 transition-colors">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${COLORS[e.type]}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate capitalize">{e.title}</p>
                        {e.severity && (
                          <Badge variant={e.severity === "critical" ? "destructive" : "secondary"} className="text-[10px] h-4 px-1">
                            {e.severity}
                          </Badge>
                        )}
                      </div>
                      {e.subtitle && (
                        <p className="text-xs text-muted-foreground truncate">{e.subtitle}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(e.ts), { locale: it, addSuffix: true })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

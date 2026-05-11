import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Activity, Send, Clock, RefreshCw } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { format, subDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import AgentStatusBadge from "./AgentStatusBadge";
import { formatGap, getAgentLiveStatus } from "@/lib/agentHealth";

interface Props {
  agent: any;
}

export function AgentHealthPanel({ agent }: Props) {
  const queryClient = useQueryClient();

  const { data: heartbeats = [] } = useQuery({
    queryKey: ["agent-heartbeats-7d", agent?.id],
    enabled: !!agent?.id,
    queryFn: async () => {
      const since = subDays(new Date(), 7).toISOString();
      const { data } = await supabase
        .from("agent_heartbeats_history")
        .select("recorded_at, status")
        .eq("agent_instance_id", agent.id)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: true });
      return data || [];
    },
    refetchInterval: 60_000,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["agent-status-events", agent?.id],
    enabled: !!agent?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_status_events")
        .select("*")
        .eq("agent_instance_id", agent.id)
        .order("occurred_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    refetchInterval: 60_000,
  });

  const chartData = useMemo(() => {
    // bucket per ora ultimi 7 giorni
    const buckets: Record<string, number> = {};
    const start = subDays(new Date(), 7);
    for (let h = 0; h < 7 * 24; h++) {
      const d = new Date(start.getTime() + h * 3600_000);
      const key = format(d, "yyyy-MM-dd HH:00");
      buckets[key] = 0;
    }
    (heartbeats as any[]).forEach((hb) => {
      const key = format(new Date(hb.recorded_at), "yyyy-MM-dd HH:00");
      if (key in buckets) buckets[key]++;
    });
    return Object.entries(buckets).map(([t, count]) => ({
      time: format(new Date(t), "dd/MM HH:mm", { locale: it }),
      count,
    }));
  }, [heartbeats]);

  const sendPing = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("agent_remote_commands").insert({
        agent_instance_id: agent.id,
        company_id: agent.company_id,
        command_type: "ping",
        payload: { requested_at: new Date().toISOString() },
        status: "pending",
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Comando ping inviato");
      queryClient.invalidateQueries({ queryKey: ["agent-status-events", agent?.id] });
    },
    onError: (e: any) => toast.error("Errore invio ping", { description: e?.message }),
  });

  const status = getAgentLiveStatus(agent);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4" /> Salute Agent
          </CardTitle>
          <div className="flex items-center gap-2">
            <AgentStatusBadge agent={agent} />
            <Button
              size="sm"
              variant="outline"
              onClick={() => sendPing.mutate()}
              disabled={sendPing.isPending || status !== "online"}
              title={status !== "online" ? "Agent non online" : "Invia comando ping"}
            >
              <Send className="h-3.5 w-3.5 mr-1" />
              Ping
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <Stat label="Ultimo heartbeat" value={formatGap(agent?.last_heartbeat)} />
          <Stat label="Ultimo update-check" value={formatGap(agent?.last_update_check)} />
          <Stat label="Versione" value={agent?.agent_version || "—"} />
          <Stat label="Stato corrente" value={status} />
        </div>

        <div>
          <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
            <Clock className="h-3 w-3" /> Heartbeat ultimi 7 giorni (per ora)
          </div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="time" tick={{ fontSize: 9 }} interval={Math.floor(chartData.length / 8)} />
                <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="hsl(var(--primary))" fill="hsl(var(--primary)/0.3)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div>
          <div className="text-xs text-muted-foreground mb-1">Ultime transizioni di stato</div>
          {events.length === 0 ? (
            <div className="text-xs text-muted-foreground italic">Nessuna transizione registrata</div>
          ) : (
            <div className="space-y-1 max-h-48 overflow-auto">
              {(events as any[]).map((e) => (
                <div key={e.id} className="flex items-center justify-between text-xs border-b py-1">
                  <span>
                    <span className="text-muted-foreground">{e.from_status || "—"} → </span>
                    <span className="font-medium">{e.to_status}</span>
                    {e.gap_minutes != null && <span className="text-muted-foreground ml-2">(gap {e.gap_minutes} min)</span>}
                  </span>
                  <span className="text-muted-foreground">{format(new Date(e.occurred_at), "dd/MM HH:mm", { locale: it })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

export default AgentHealthPanel;
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowDownCircle, ArrowUpCircle, RefreshCw, Network } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface AgentDeviceChangesTimelineProps {
  agentId?: string;
  companyId?: string;
  limit?: number;
}

interface DeviceChange {
  id: string;
  agent_instance_id: string;
  change_type: "appeared" | "disappeared" | "reappeared";
  device_ip: string | null;
  device_mac: string | null;
  device_serial: string | null;
  device_brand: string | null;
  device_model: string | null;
  detected_at: string;
  acknowledged: boolean;
}

export function AgentDeviceChangesTimeline({ agentId, companyId, limit = 30 }: AgentDeviceChangesTimelineProps) {
  const { data: changes = [], refetch, isLoading } = useQuery({
    queryKey: ["agent-device-changes", agentId, companyId, limit],
    queryFn: async () => {
      let q = supabase
        .from("agent_device_changes")
        .select("id, agent_instance_id, change_type, device_ip, device_mac, device_serial, device_brand, device_model, detected_at, acknowledged")
        .order("detected_at", { ascending: false })
        .limit(limit);
      if (agentId) q = q.eq("agent_instance_id", agentId);
      else if (companyId) q = q.eq("company_id", companyId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as DeviceChange[];
    },
    refetchInterval: 60 * 1000,
  });

  const triggerScan = async () => {
    await supabase.functions.invoke("detect-device-changes", { body: {} });
    setTimeout(() => refetch(), 2000);
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Network className="h-4 w-4" />
          Modifiche Rete
          {changes.length > 0 && <Badge variant="secondary">{changes.length}</Badge>}
        </CardTitle>
        <Button size="sm" variant="ghost" onClick={triggerScan} disabled={isLoading}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Rileva ora
        </Button>
      </CardHeader>
      <CardContent>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Nessuna modifica rilevata. La rete è stabile.
          </p>
        ) : (
          <ScrollArea className="h-[400px] pr-3">
            <div className="space-y-2">
              {changes.map((c) => {
                const isAppeared = c.change_type === "appeared" || c.change_type === "reappeared";
                return (
                  <div
                    key={c.id}
                    className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/40 transition-colors"
                  >
                    {isAppeared ? (
                      <ArrowUpCircle className="h-5 w-5 text-success shrink-0 mt-0.5" />
                    ) : (
                      <ArrowDownCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">
                          {isAppeared ? "Comparso" : "Scomparso"}: {c.device_brand || ""} {c.device_model || "Dispositivo sconosciuto"}
                        </span>
                        {!c.acknowledged && (
                          <Badge variant="outline" className="text-[10px] h-4">Nuovo</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 space-x-2">
                        {c.device_ip && <span>IP: <code className="text-foreground">{c.device_ip}</code></span>}
                        {c.device_serial && <span>SN: <code className="text-foreground">{c.device_serial}</code></span>}
                        {c.device_mac && <span>MAC: <code className="text-foreground">{c.device_mac}</code></span>}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(c.detected_at), { addSuffix: true, locale: it })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

export default AgentDeviceChangesTimeline;

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert, Check, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  companyId?: string;
}

/**
 * Sprint 4: feed anomalie traffico rilevate da sniffing npcap.
 */
export function TrafficAnomaliesPanel({ companyId }: Props) {
  const queryClient = useQueryClient();

  const { data: anomalies = [] } = useQuery({
    queryKey: ["traffic-anomalies", companyId],
    queryFn: async () => {
      let q = supabase
        .from("agent_traffic_anomalies")
        .select("*")
        .order("detected_at", { ascending: false })
        .limit(100);
      if (companyId) q = q.eq("company_id", companyId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 60000,
  });

  const ack = useMutation({
    mutationFn: async ({ id, whitelist }: { id: string; whitelist?: boolean }) => {
      const { error } = await supabase
        .from("agent_traffic_anomalies")
        .update({
          acknowledged: true,
          acknowledged_at: new Date().toISOString(),
          whitelisted: whitelist || false,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["traffic-anomalies", companyId] });
      toast.success("Anomalia gestita");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const sevColor = (s: string) =>
    s === "critical" ? "destructive" : s === "high" ? "destructive" : s === "medium" ? "default" : "secondary";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldAlert className="h-4 w-4" />
          Anomalie traffico rete
          {anomalies.filter((a: any) => !a.acknowledged).length > 0 && (
            <Badge variant="destructive" className="text-xs">
              {anomalies.filter((a: any) => !a.acknowledged).length} nuove
            </Badge>
          )}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Rilevamento sniffing npcap (agent v4.4.0+). Port scan, traffico verso IP esterni sospetti.
        </p>
      </CardHeader>
      <CardContent>
        {anomalies.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground">
            <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-50 text-green-500" />
            Nessuna anomalia rilevata
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {anomalies.map((a: any) => (
              <div
                key={a.id}
                className={`text-xs border rounded p-2 ${a.acknowledged ? "bg-muted/30 opacity-60" : "bg-background"}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={sevColor(a.severity) as any} className="text-[10px]">
                      {a.severity}
                    </Badge>
                    <span className="font-medium">{a.anomaly_type}</span>
                  </div>
                  {!a.acknowledged && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => ack.mutate({ id: a.id })}>
                        <Check className="h-3 w-3 mr-0.5" /> ACK
                      </Button>
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => ack.mutate({ id: a.id, whitelist: true })}>
                        Whitelist
                      </Button>
                    </div>
                  )}
                </div>
                <div className="font-mono text-[11px]">
                  {a.source_ip || "?"} → {a.destination_ip}{a.destination_port ? `:${a.destination_port}` : ""}
                  {a.protocol && <span className="ml-1 text-muted-foreground">[{a.protocol}]</span>}
                </div>
                {a.description && <div className="mt-1 text-muted-foreground">{a.description}</div>}
                <div className="mt-1 text-muted-foreground text-[10px]">
                  {formatDistanceToNow(new Date(a.detected_at), { locale: it, addSuffix: true })}
                  {a.bytes_transferred && ` · ${(a.bytes_transferred / 1024).toFixed(1)} KB`}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

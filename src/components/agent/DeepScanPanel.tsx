import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ScanSearch, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  agentInstanceId: string;
  companyId?: string;
}

/**
 * Sprint 4: trigger di deep scan on-demand con progress live.
 */
export function DeepScanPanel({ agentInstanceId, companyId }: Props) {
  const queryClient = useQueryClient();
  const [subnetOverride, setSubnetOverride] = useState("");

  // Ultima sessione di scan (per progress)
  const { data: latestSession } = useQuery({
    queryKey: ["latest-scan-session", agentInstanceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_scan_sessions")
        .select("*")
        .eq("agent_instance_id", agentInstanceId)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: 5000,
  });

  // Realtime subscription a sessioni
  useEffect(() => {
    const channel = supabase
      .channel(`scan-sessions-${agentInstanceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agent_scan_sessions", filter: `agent_instance_id=eq.${agentInstanceId}` },
        () => queryClient.invalidateQueries({ queryKey: ["latest-scan-session", agentInstanceId] })
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [agentInstanceId, queryClient]);

  const triggerScan = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "deep_scan",
          payload: {
            subnet: subnetOverride || undefined,
            full: true,
          },
        },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Deep scan accodato. L'agent lo eseguirà al prossimo polling (15s).");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const isRunning = latestSession?.status === "running";
  const progress = latestSession && latestSession.ips_attempted
    ? Math.min(100, ((latestSession.ips_responded || 0) / latestSession.ips_attempted) * 100)
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ScanSearch className="h-4 w-4" />
          Scansione profonda on-demand
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label className="text-xs">Subnet override (opzionale, CIDR)</Label>
          <div className="flex gap-2">
            <Input
              placeholder="es. 192.168.1.0/24"
              value={subnetOverride}
              onChange={(e) => setSubnetOverride(e.target.value)}
              className="text-sm"
            />
            <Button
              onClick={() => triggerScan.mutate()}
              disabled={triggerScan.isPending || isRunning}
              size="sm"
            >
              {triggerScan.isPending || isRunning ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <ScanSearch className="h-4 w-4 mr-1" />
              )}
              Scansiona ora
            </Button>
          </div>
        </div>

        {latestSession && (
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Ultima scansione</span>
              <Badge variant={isRunning ? "default" : "secondary"} className="text-xs">
                {latestSession.status} · {latestSession.scan_mode}
              </Badge>
            </div>
            {isRunning && (
              <>
                <Progress value={progress} className="h-2" />
                <div className="text-xs text-muted-foreground">
                  {latestSession.ips_responded || 0} / {latestSession.ips_attempted || 0} IP scansionati ·
                  {" "}{latestSession.printers_found || 0} stampanti trovate
                </div>
              </>
            )}
            {!isRunning && (
              <div className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(latestSession.started_at), { locale: it, addSuffix: true })} ·
                {" "}{latestSession.printers_found || 0} stampanti ·
                {" "}{latestSession.duration_ms ? `${(latestSession.duration_ms / 1000).toFixed(1)}s` : "—"}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

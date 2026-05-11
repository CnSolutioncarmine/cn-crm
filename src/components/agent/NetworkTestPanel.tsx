import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Activity, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  agentInstanceId: string;
}

/**
 * Sprint 4: tester ping/traceroute/portscan via comandi remoti.
 */
export function NetworkTestPanel({ agentInstanceId }: Props) {
  const queryClient = useQueryClient();
  const [testType, setTestType] = useState<"ping" | "traceroute" | "portscan">("ping");
  const [target, setTarget] = useState("");
  const [ports, setPorts] = useState("80,443,9100,515,631");

  const { data: history = [] } = useQuery({
    queryKey: ["network-test-history", agentInstanceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_remote_commands")
        .select("*")
        .eq("agent_instance_id", agentInstanceId)
        .eq("command_type", "network_test")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 5000,
  });

  const runTest = useMutation({
    mutationFn: async () => {
      if (!target.trim()) throw new Error("Inserisci un target");
      const payload: any = { type: testType, target: target.trim() };
      if (testType === "portscan") {
        payload.ports = ports.split(",").map(p => parseInt(p.trim())).filter(Boolean);
      }
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: { agent_instance_id: agentInstanceId, command_type: "network_test", payload },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Test accodato");
      queryClient.invalidateQueries({ queryKey: ["network-test-history", agentInstanceId] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="h-4 w-4" />
          Test connettività
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Tipo</Label>
            <Select value={testType} onValueChange={(v: any) => setTestType(v)}>
              <SelectTrigger className="text-sm h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ping">Ping</SelectItem>
                <SelectItem value="traceroute">Traceroute</SelectItem>
                <SelectItem value="portscan">Port scan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 col-span-2">
            <Label className="text-xs">Target IP/host</Label>
            <Input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="192.168.1.1" className="text-sm h-9" />
          </div>
        </div>

        {testType === "portscan" && (
          <div className="space-y-1">
            <Label className="text-xs">Porte (separate da virgola)</Label>
            <Input value={ports} onChange={(e) => setPorts(e.target.value)} className="text-sm h-9" />
          </div>
        )}

        <Button onClick={() => runTest.mutate()} disabled={runTest.isPending} size="sm" className="w-full">
          {runTest.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Activity className="h-4 w-4 mr-1" />}
          Esegui test
        </Button>

        {history.length > 0 && (
          <div className="space-y-2 pt-3 border-t max-h-72 overflow-y-auto">
            <div className="text-xs font-medium text-muted-foreground">History recente</div>
            {history.map((h: any) => (
              <div key={h.id} className="text-xs border rounded p-2 bg-muted/30">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono">{h.payload?.type} → {h.payload?.target}</span>
                  <Badge variant={h.status === "completed" ? "default" : h.status === "failed" ? "destructive" : "secondary"} className="text-[10px]">
                    {h.status}
                  </Badge>
                </div>
                <div className="text-muted-foreground text-[10px]">
                  {formatDistanceToNow(new Date(h.created_at), { locale: it, addSuffix: true })}
                </div>
                {h.result && (
                  <pre className="mt-1 text-[10px] whitespace-pre-wrap bg-background p-1.5 rounded max-h-32 overflow-auto">
                    {JSON.stringify(h.result, null, 2)}
                  </pre>
                )}
                {h.error_message && <div className="text-destructive text-[10px] mt-1">{h.error_message}</div>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

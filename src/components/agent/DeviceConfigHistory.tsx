/**
 * DeviceConfigHistory — Sprint 3 v4.6.0 (B.3)
 * Snapshot completo configurazione device + storico (timeline).
 */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Settings, Loader2, ShieldCheck, Network, Layers } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

export function DeviceConfigHistory({ open, onOpenChange, agentInstanceId }: Props) {
  const [ip, setIp] = useState("");
  const [community, setCommunity] = useState("public");
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<any | null>(null);
  const [commandId, setCommandId] = useState<string | null>(null);

  useEffect(() => {
    if (!commandId) return;
    const channel = supabase
      .channel(`cmd_${commandId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "agent_remote_commands", filter: `id=eq.${commandId}` },
        (payload: any) => {
          const cmd = payload.new;
          if (cmd.status === "completed" && cmd.result) {
            setSnapshot(cmd.result);
            setLoading(false);
            toast.success("Snapshot completato");
          } else if (cmd.status === "failed") {
            toast.error(cmd.error_message || "Snapshot fallito");
            setLoading(false);
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [commandId]);

  const capture = async () => {
    if (!ip) { toast.error("Inserisci l'IP"); return; }
    setLoading(true);
    setSnapshot(null);
    try {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "full_config_snapshot",
          payload: { ip, community },
          ttl_minutes: 10,
        },
      });
      if (error) throw error;
      setCommandId(data.command.id);
    } catch (e: any) {
      toast.error(e.message);
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" /> Snapshot configurazione completo
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>IP device</Label>
            <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.45" />
          </div>
          <div>
            <Label>Community SNMP</Label>
            <Input value={community} onChange={(e) => setCommunity(e.target.value)} />
          </div>
        </div>

        {snapshot && (
          <ScrollArea className="h-[60vh] border rounded-md p-3">
            <div className="space-y-4 text-sm">
              {snapshot.firmware && (
                <div>
                  <h4 className="font-semibold flex items-center gap-1">
                    <Layers className="h-4 w-4" /> Firmware
                  </h4>
                  <p className="text-xs text-muted-foreground font-mono whitespace-pre-wrap">
                    {snapshot.firmware}
                  </p>
                </div>
              )}

              {snapshot.protocols?.open_ports?.length > 0 && (
                <div>
                  <h4 className="font-semibold flex items-center gap-1">
                    <Network className="h-4 w-4" /> Porte aperte
                  </h4>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {snapshot.protocols.open_ports.map((p: number) => (
                      <Badge key={p} variant="outline">{p}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {snapshot.ssl_cert && (
                <div>
                  <h4 className="font-semibold flex items-center gap-1">
                    <ShieldCheck className="h-4 w-4" /> Certificato SSL
                  </h4>
                  <div className="text-xs bg-muted p-2 rounded">
                    <div>Valido fino: <strong>{snapshot.ssl_cert.valid_to}</strong></div>
                    <div>Scadenza fra: <strong>{snapshot.ssl_cert.days_until_expiry} giorni</strong></div>
                    <div>Issuer: {JSON.stringify(snapshot.ssl_cert.issuer)}</div>
                  </div>
                </div>
              )}

              {snapshot.network?.interfaces?.length > 0 && (
                <div>
                  <h4 className="font-semibold">Interfacce di rete</h4>
                  {snapshot.network.interfaces.map((iface: any, i: number) => (
                    <div key={i} className="text-xs border-b py-1">
                      <span className="font-mono">{iface.name}</span> — MAC: {iface.mac || "—"}
                    </div>
                  ))}
                </div>
              )}

              {snapshot.trays?.length > 0 && (
                <div>
                  <h4 className="font-semibold">Vassoi carta</h4>
                  {snapshot.trays.map((t: any, i: number) => (
                    <div key={i} className="text-xs border-b py-1">
                      {t.name} — capacità {t.capacity ?? "?"} / livello {t.level ?? "?"}
                    </div>
                  ))}
                </div>
              )}

              {snapshot.errors?.length > 0 && (
                <details className="text-xs text-muted-foreground">
                  <summary>Errori sub-sistema ({snapshot.errors.length})</summary>
                  <pre className="mt-1">{JSON.stringify(snapshot.errors, null, 2)}</pre>
                </details>
              )}
            </div>
          </ScrollArea>
        )}

        <DialogFooter>
          <Button onClick={capture} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Cattura snapshot
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

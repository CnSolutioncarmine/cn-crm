/**
 * DeviceEventsTimeline — Sprint 3 v4.6.0 (B.5)
 * Receiver syslog UDP 514 + timeline eventi nativi.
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
import { Radio, Play, Square, RefreshCw, Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

interface Event {
  received_at: string;
  source_ip: string;
  facility?: string | null;
  severity?: string | null;
  hostname?: string | null;
  app?: string | null;
  msg: string;
}

const SEVERITY_COLOR: Record<string, string> = {
  emergency: "bg-red-600 text-white",
  alert: "bg-red-500 text-white",
  critical: "bg-red-400 text-white",
  error: "bg-orange-500 text-white",
  warning: "bg-yellow-500",
  notice: "bg-blue-400 text-white",
  info: "bg-blue-300",
  debug: "bg-gray-300",
};

export function DeviceEventsTimeline({ open, onOpenChange, agentInstanceId }: Props) {
  const [allowedIps, setAllowedIps] = useState("");
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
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
            if (cmd.result.events) {
              setEvents((prev) => [...cmd.result.events, ...prev].slice(0, 1000));
            }
            if (cmd.result.ok && cmd.result.port) {
              setRunning(true);
              toast.success(`Receiver attivo su :${cmd.result.port}`);
            }
            if (cmd.result.was_running !== undefined) {
              setRunning(false);
              toast.info("Receiver fermato");
            }
            setLoading(false);
          } else if (cmd.status === "failed") {
            toast.error(cmd.error_message || "Operazione fallita");
            setLoading(false);
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [commandId]);

  const send = async (action: "start" | "stop" | "drain" | "peek", extra: any = {}) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "tail_device_syslog",
          payload: {
            action,
            allowed_ips: allowedIps.split(",").map((s) => s.trim()).filter(Boolean),
            ...extra,
          },
          ttl_minutes: 5,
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
            <Radio className="h-5 w-5" /> Syslog device · timeline eventi
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <Label>IP autorizzati (CSV, vuoto = tutti)</Label>
          <Input
            value={allowedIps}
            onChange={(e) => setAllowedIps(e.target.value)}
            placeholder="192.168.1.45, 192.168.1.46"
          />
          <p className="text-xs text-muted-foreground">
            L'agent ascolta UDP :514. Configura le stampanti perché inoltrino syslog all'IP dell'agent.
          </p>
        </div>

        <div className="flex gap-2">
          <Button onClick={() => send("start")} disabled={loading || running}>
            <Play className="h-4 w-4 mr-1" /> Avvia
          </Button>
          <Button variant="outline" onClick={() => send("stop")} disabled={loading || !running}>
            <Square className="h-4 w-4 mr-1" /> Ferma
          </Button>
          <Button variant="outline" onClick={() => send("drain", { limit: 500 })} disabled={loading}>
            <RefreshCw className="h-4 w-4 mr-1" /> Drena eventi
          </Button>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <Badge variant={running ? "default" : "secondary"} className="ml-auto self-center">
            {running ? "🟢 Receiver attivo" : "⚪ Stopped"}
          </Badge>
        </div>

        <ScrollArea className="h-[50vh] border rounded-md p-2 font-mono text-xs">
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground p-4 text-center">
              Nessun evento ancora. Avvia il receiver e invia syslog dai device.
            </p>
          ) : (
            events.map((e, i) => (
              <div key={i} className="border-b py-1 flex gap-2">
                <span className="text-muted-foreground shrink-0">
                  {new Date(e.received_at).toLocaleTimeString()}
                </span>
                {e.severity && (
                  <span className={`px-1 rounded text-[10px] shrink-0 ${SEVERITY_COLOR[e.severity] || ""}`}>
                    {e.severity}
                  </span>
                )}
                <span className="text-muted-foreground shrink-0">{e.source_ip}</span>
                {e.app && <span className="text-primary shrink-0">{e.app}</span>}
                <span className="break-all">{e.msg}</span>
              </div>
            ))
          )}
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => setEvents([])}>
            Pulisci viewer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Activity, Wifi, Search, Globe, ScrollText, Brain,
  CheckCircle2, XCircle, Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
  targetIp: string;
  deviceLabel?: string;
}

type StepStatus = "idle" | "running" | "success" | "error";
interface Step {
  key: string;
  label: string;
  icon: typeof Wifi;
  command: string;
  payloadFn: (ip: string) => Record<string, unknown>;
}

const STEPS: Step[] = [
  { key: "ping",   label: "Connettività (ping/TCP)", icon: Wifi,       command: "tcp_ping",      payloadFn: (ip) => ({ ip, ports: [80, 443, 161, 631, 9100] }) },
  { key: "snmp",   label: "Identificazione SNMP",    icon: Search,     command: "snmp_walk",     payloadFn: (ip) => ({ ip, oid: "1.3.6.1.2.1.1", limit: 20 }) },
  { key: "web",    label: "Web console raggiungibile", icon: Globe,    command: "fetch_web_page",payloadFn: (ip) => ({ ip, path: "/" }) },
  { key: "events", label: "Recupero eventi recenti", icon: ScrollText, command: "get_native_events", payloadFn: (ip) => ({ ip, limit: 10 }) },
  { key: "ai",     label: "Diagnosi AI sintetica",   icon: Brain,      command: "ai_diagnose_device", payloadFn: (ip) => ({ ip, scope: "summary" }) },
];

export function DeviceDiagnosticWizard({ open, onOpenChange, agentInstanceId, targetIp, deviceLabel }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [statuses, setStatuses] = useState<Record<string, StepStatus>>({});
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);

  const reset = () => {
    setStepIdx(0);
    setStatuses({});
    setRunning(false);
    setCompleted(false);
  };

  async function runAll() {
    if (!targetIp) {
      toast.error("IP del dispositivo mancante");
      return;
    }
    setRunning(true);
    setCompleted(false);
    const newStatuses: Record<string, StepStatus> = {};
    for (let i = 0; i < STEPS.length; i++) {
      setStepIdx(i);
      newStatuses[STEPS[i].key] = "running";
      setStatuses({ ...newStatuses });
      try {
        const { data: userData } = await supabase.auth.getUser();
        const { error } = await supabase.functions.invoke(
          "agent-remote-commands/enqueue",
          {
            body: {
              agent_instance_id: agentInstanceId,
              command_type: STEPS[i].command,
              payload: STEPS[i].payloadFn(targetIp),
              requested_by: userData?.user?.id,
              ttl_minutes: 10,
            },
          },
        );
        if (error) throw error;
        newStatuses[STEPS[i].key] = "success";
      } catch (e) {
        console.warn(`[diag] step ${STEPS[i].key} failed`, e);
        newStatuses[STEPS[i].key] = "error";
      }
      setStatuses({ ...newStatuses });
      await new Promise((r) => setTimeout(r, 350));
    }
    setRunning(false);
    setCompleted(true);
    toast.success("Diagnostica completata. Risultati disponibili nei pannelli dedicati.");
  }

  const progressPct = Math.round(
    (Object.values(statuses).filter((s) => s === "success" || s === "error").length / STEPS.length) * 100,
  );

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Diagnostica completa
          </DialogTitle>
          <DialogDescription>
            Esegue 5 controlli automatici su <span className="font-mono">{targetIp || "—"}</span>
            {deviceLabel ? ` · ${deviceLabel}` : ""}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Progress value={progressPct} className="h-2" />

          <div className="space-y-2">
            {STEPS.map((s, i) => {
              const st = statuses[s.key] || "idle";
              const Icon = s.icon;
              const active = i === stepIdx && running;
              return (
                <div
                  key={s.key}
                  className={`flex items-center gap-3 p-3 rounded-md border transition-colors ${
                    active ? "border-primary bg-primary/5" : "bg-card"
                  }`}
                >
                  <div className={`h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${
                    st === "success" ? "bg-success/10 text-success" :
                    st === "error" ? "bg-destructive/10 text-destructive" :
                    st === "running" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                  }`}>
                    {st === "running" ? <Loader2 className="h-4 w-4 animate-spin" /> :
                     st === "success" ? <CheckCircle2 className="h-4 w-4" /> :
                     st === "error"   ? <XCircle className="h-4 w-4" /> :
                                        <Icon className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-[11px] text-muted-foreground font-mono truncate">
                      cmd: {s.command}
                    </p>
                  </div>
                  {st !== "idle" && (
                    <Badge variant={
                      st === "success" ? "default" :
                      st === "error" ? "destructive" :
                      "secondary"
                    } className="text-[10px]">
                      {st === "success" ? "OK" : st === "error" ? "FAIL" : "..."}
                    </Badge>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t">
            <p className="text-xs text-muted-foreground">
              {completed ? "Diagnostica completa. Apri i pannelli specifici per i dettagli." :
               running ? `Step ${stepIdx + 1} di ${STEPS.length} in corso...` :
               "I comandi vengono accodati all'agent ed eseguiti in sequenza."}
            </p>
            <div className="flex gap-2">
              {completed && (
                <Button variant="outline" size="sm" onClick={reset}>Nuova diagnostica</Button>
              )}
              {!completed && (
                <Button size="sm" onClick={runAll} disabled={running || !targetIp}>
                  {running ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Activity className="h-3.5 w-3.5 mr-2" />}
                  Avvia diagnostica
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

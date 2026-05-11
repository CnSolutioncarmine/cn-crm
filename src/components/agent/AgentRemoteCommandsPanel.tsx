import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Power,
  Wifi,
  ScanSearch,
  HardDriveDownload,
  ScrollText,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Globe,
  Terminal as TerminalIcon,
  Monitor,
  Search as SearchIcon,
  BookOpen,
  FileBarChart,
  Settings,
  Thermometer,
  Radio,
  Network,
  Brain,
} from "lucide-react";
import { PrinterWebConsoleDialog } from "./PrinterWebConsoleDialog";
import { RemoteTerminalDialog } from "./RemoteTerminalDialog";
import { RemoteDesktopDialog } from "./RemoteDesktopDialog";
import { SnmpWalkTool } from "./SnmpWalkTool";
import { AddressBookManager } from "./AddressBookManager";
import { JobAccountingDashboard } from "./JobAccountingDashboard";
import { DeviceConfigHistory } from "./DeviceConfigHistory";
import { EnvSensorsCharts } from "./EnvSensorsCharts";
import { DeviceEventsTimeline } from "./DeviceEventsTimeline";
import { NetworkDiscoveryDashboard } from "./NetworkDiscoveryDashboard";
import { IntelligenceDashboard } from "./IntelligenceDashboard";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  agentInstanceId: string;
  companyId?: string;
}

const COMMAND_TYPES = [
  { value: "wake_on_lan", label: "Wake-on-LAN", icon: Power },
  { value: "network_test", label: "Test rete (ping/traceroute)", icon: Wifi },
  { value: "deep_scan", label: "Scansione profonda", icon: ScanSearch },
  { value: "printer_config_backup", label: "Backup config stampante", icon: HardDriveDownload },
  { value: "tail_logs", label: "Streaming log live", icon: ScrollText },
];

export function AgentRemoteCommandsPanel({ agentInstanceId }: Props) {
  const [commands, setCommands] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [commandType, setCommandType] = useState<string>("network_test");
  const [payload, setPayload] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  // v4.5.0 — Group A dialogs
  const [webConsoleOpen, setWebConsoleOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [snmpWalkOpen, setSnmpWalkOpen] = useState(false);
  // v4.6.0 — Group B dialogs
  const [addressBookOpen, setAddressBookOpen] = useState(false);
  const [jobAccountingOpen, setJobAccountingOpen] = useState(false);
  const [configHistoryOpen, setConfigHistoryOpen] = useState(false);
  const [envSensorsOpen, setEnvSensorsOpen] = useState(false);
  const [eventsTimelineOpen, setEventsTimelineOpen] = useState(false);
  // v4.7.0 — Group C dialog
  const [networkDiscoveryOpen, setNetworkDiscoveryOpen] = useState(false);
  // v4.8.0 — Group D dialog
  const [intelligenceOpen, setIntelligenceOpen] = useState(false);

  useEffect(() => {
    if (!agentInstanceId) return;
    void load();

    const channel = supabase
      .channel(`remote_cmds_${agentInstanceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_remote_commands",
          filter: `agent_instance_id=eq.${agentInstanceId}`,
        },
        () => void load(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [agentInstanceId]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("agent_remote_commands")
      .select("*")
      .eq("agent_instance_id", agentInstanceId)
      .order("created_at", { ascending: false })
      .limit(20);
    setLoading(false);
    if (error) {
      console.error(error);
      return;
    }
    setCommands(data || []);
  }

  async function sendCommand() {
    setSending(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: commandType,
          payload,
          requested_by: userData?.user?.id,
        },
      });
      if (error) throw error;
      toast.success("Comando inviato all'agent");
      setDialogOpen(false);
      setPayload({});
      void load();
    } catch (e: any) {
      toast.error(`Errore invio comando: ${e.message}`);
    } finally {
      setSending(false);
    }
  }

  function statusBadge(status: string) {
    const map: Record<string, { variant: any; icon: any; label: string }> = {
      pending: { variant: "secondary", icon: Clock, label: "In attesa" },
      sent: { variant: "default", icon: Send, label: "Inviato" },
      running: { variant: "default", icon: Loader2, label: "In esecuzione" },
      completed: { variant: "outline", icon: CheckCircle2, label: "Completato" },
      failed: { variant: "destructive", icon: XCircle, label: "Fallito" },
      expired: { variant: "secondary", icon: XCircle, label: "Scaduto" },
    };
    const cfg = map[status] || map.pending;
    const Icon = cfg.icon;
    return (
      <Badge variant={cfg.variant} className="gap-1">
        <Icon className={`h-3 w-3 ${status === "running" ? "animate-spin" : ""}`} />
        {cfg.label}
      </Badge>
    );
  }

  function renderPayloadFields() {
    switch (commandType) {
      case "wake_on_lan":
        return (
          <>
            <div>
              <Label>MAC Address</Label>
              <Input
                placeholder="AA:BB:CC:DD:EE:FF"
                value={payload.mac_address || ""}
                onChange={(e) => setPayload({ ...payload, mac_address: e.target.value })}
              />
            </div>
            <div>
              <Label>Subnet broadcast (opzionale)</Label>
              <Input
                placeholder="192.168.1.255"
                value={payload.target_ip || ""}
                onChange={(e) => setPayload({ ...payload, target_ip: e.target.value })}
              />
            </div>
          </>
        );
      case "network_test":
        return (
          <>
            <div>
              <Label>Tipo test</Label>
              <Select
                value={payload.type || "ping"}
                onValueChange={(v) => setPayload({ ...payload, type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ping">Ping</SelectItem>
                  <SelectItem value="traceroute">Traceroute</SelectItem>
                  <SelectItem value="portscan">Port Scan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>IP/Host target</Label>
              <Input
                placeholder="192.168.1.1 o google.com"
                value={payload.target || ""}
                onChange={(e) => setPayload({ ...payload, target: e.target.value })}
              />
            </div>
          </>
        );
      case "deep_scan":
        return (
          <div>
            <Label>Subnet (opzionale, default = config agent)</Label>
            <Input
              placeholder="192.168.1.0/24"
              value={payload.subnet || ""}
              onChange={(e) => setPayload({ ...payload, subnet: e.target.value })}
            />
          </div>
        );
      case "printer_config_backup":
        return (
          <>
            <div>
              <Label>Serial number stampante</Label>
              <Input
                placeholder="ABC123XYZ"
                value={payload.printer_serial || ""}
                onChange={(e) => setPayload({ ...payload, printer_serial: e.target.value })}
              />
            </div>
            <div>
              <Label>IP stampante</Label>
              <Input
                placeholder="192.168.1.45"
                value={payload.printer_ip || ""}
                onChange={(e) => setPayload({ ...payload, printer_ip: e.target.value })}
              />
            </div>
          </>
        );
      case "tail_logs":
        return (
          <div>
            <Label>Durata streaming (sec)</Label>
            <Input
              type="number"
              placeholder="300"
              value={payload.duration_sec || ""}
              onChange={(e) => setPayload({ ...payload, duration_sec: e.target.value })}
            />
          </div>
        );
      default:
        return null;
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Comandi remoti agent</CardTitle>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Send className="h-4 w-4 mr-2" />
              Nuovo comando
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invia comando all'agent</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div>
                <Label>Tipo comando</Label>
                <Select value={commandType} onValueChange={(v) => { setCommandType(v); setPayload({}); }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMMAND_TYPES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {renderPayloadFields()}
              <p className="text-xs text-muted-foreground">
                ⚠️ Richiede agent v4.4.0+. Comandi inviati ad agent precedenti verranno ignorati.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button onClick={sendCommand} disabled={sending}>
                {sending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Invia
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {/* v4.5.0 — Group A: Remote Access quick actions */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
          <Button variant="outline" size="sm" onClick={() => setWebConsoleOpen(true)}>
            <Globe className="h-4 w-4 mr-1" /> Console Web
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTerminalOpen(true)}>
            <TerminalIcon className="h-4 w-4 mr-1" /> Terminale
          </Button>
          <Button variant="outline" size="sm" onClick={() => setDesktopOpen(true)}>
            <Monitor className="h-4 w-4 mr-1" /> Desktop VNC/RDP
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSnmpWalkOpen(true)}>
            <SearchIcon className="h-4 w-4 mr-1" /> SNMP Walk
          </Button>
        </div>
        {/* v4.6.0 — Group B: Extended Data quick actions */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4 pb-4 border-b">
          <Button variant="outline" size="sm" onClick={() => setAddressBookOpen(true)}>
            <BookOpen className="h-4 w-4 mr-1" /> Rubrica
          </Button>
          <Button variant="outline" size="sm" onClick={() => setJobAccountingOpen(true)}>
            <FileBarChart className="h-4 w-4 mr-1" /> Job
          </Button>
          <Button variant="outline" size="sm" onClick={() => setConfigHistoryOpen(true)}>
            <Settings className="h-4 w-4 mr-1" /> Config
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEnvSensorsOpen(true)}>
            <Thermometer className="h-4 w-4 mr-1" /> Sensori
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEventsTimelineOpen(true)}>
            <Radio className="h-4 w-4 mr-1" /> Syslog
          </Button>
        </div>
        {/* v4.7.0 — Group C: Extended Discovery */}
        <div className="mb-4 pb-4 border-b">
          <Button variant="default" size="sm" onClick={() => setNetworkDiscoveryOpen(true)} className="w-full md:w-auto">
            <Network className="h-4 w-4 mr-2" /> Network Discovery (VoIP / Cam / UPS / NAS / Switch / IoT)
          </Button>
        </div>
        {/* v4.8.0 — Group D: Intelligence */}
        <div className="mb-4 pb-4 border-b">
          <Button
            size="sm"
            onClick={() => setIntelligenceOpen(true)}
            className="w-full md:w-auto bg-gradient-to-r from-primary to-primary/70 hover:opacity-90"
          >
            <Brain className="h-4 w-4 mr-2" /> Intelligence (ML / RTT / Energy / Predict / Benchmark)
          </Button>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground">Caricamento...</p>
        ) : commands.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun comando inviato a questo agent.</p>
        ) : (
          <div className="space-y-2">
            {commands.map((cmd) => (
              <div
                key={cmd.id}
                className="flex items-start justify-between gap-2 p-3 border rounded-md bg-card"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{cmd.command_type}</span>
                    {statusBadge(cmd.status)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(cmd.created_at), { addSuffix: true, locale: it })}
                  </p>
                  {cmd.payload && Object.keys(cmd.payload).length > 0 && (
                    <pre className="text-xs mt-2 p-2 bg-muted rounded overflow-x-auto">
                      {JSON.stringify(cmd.payload, null, 2)}
                    </pre>
                  )}
                  {cmd.result && (
                    <pre className="text-xs mt-2 p-2 bg-muted rounded overflow-x-auto max-h-40 overflow-y-auto">
                      {JSON.stringify(cmd.result, null, 2)}
                    </pre>
                  )}
                  {cmd.error_message && (
                    <p className="text-xs text-destructive mt-1">{cmd.error_message}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* v4.5.0 — Group A: Remote Access dialogs */}
      <PrinterWebConsoleDialog open={webConsoleOpen} onOpenChange={setWebConsoleOpen} agentInstanceId={agentInstanceId} />
      <RemoteTerminalDialog open={terminalOpen} onOpenChange={setTerminalOpen} agentInstanceId={agentInstanceId} />
      <RemoteDesktopDialog open={desktopOpen} onOpenChange={setDesktopOpen} agentInstanceId={agentInstanceId} />
      <SnmpWalkTool open={snmpWalkOpen} onOpenChange={setSnmpWalkOpen} agentInstanceId={agentInstanceId} />
      {/* v4.6.0 — Group B: Extended Data dialogs */}
      <AddressBookManager open={addressBookOpen} onOpenChange={setAddressBookOpen} agentInstanceId={agentInstanceId} />
      <JobAccountingDashboard open={jobAccountingOpen} onOpenChange={setJobAccountingOpen} agentInstanceId={agentInstanceId} />
      <DeviceConfigHistory open={configHistoryOpen} onOpenChange={setConfigHistoryOpen} agentInstanceId={agentInstanceId} />
      <EnvSensorsCharts open={envSensorsOpen} onOpenChange={setEnvSensorsOpen} agentInstanceId={agentInstanceId} />
      <DeviceEventsTimeline open={eventsTimelineOpen} onOpenChange={setEventsTimelineOpen} agentInstanceId={agentInstanceId} />
      {/* v4.7.0 — Group C: Extended Discovery dashboard */}
      <NetworkDiscoveryDashboard open={networkDiscoveryOpen} onOpenChange={setNetworkDiscoveryOpen} agentInstanceId={agentInstanceId} />
      {/* v4.8.0 — Group D: Intelligence dashboard */}
      <IntelligenceDashboard open={intelligenceOpen} onOpenChange={setIntelligenceOpen} agentInstanceId={agentInstanceId} />
    </Card>
  );
}

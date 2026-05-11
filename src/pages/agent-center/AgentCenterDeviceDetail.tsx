import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft, Globe, Terminal, Activity, Search, BookOpen, FileBarChart,
  HardDriveDownload, Bell, Thermometer, Brain, Stethoscope,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PrinterWebConsoleDialog } from "@/components/agent/PrinterWebConsoleDialog";
import { RemoteTerminalDialog } from "@/components/agent/RemoteTerminalDialog";
import { SnmpWalkTool } from "@/components/agent/SnmpWalkTool";
import { AddressBookManager } from "@/components/agent/AddressBookManager";
import { JobAccountingDashboard } from "@/components/agent/JobAccountingDashboard";
import { DeviceConfigHistory } from "@/components/agent/DeviceConfigHistory";
import { DeviceEventsTimeline } from "@/components/agent/DeviceEventsTimeline";
import { EnvSensorsCharts } from "@/components/agent/EnvSensorsCharts";
import { IntelligenceDashboard } from "@/components/agent/IntelligenceDashboard";
import { DeviceDiagnosticWizard } from "@/components/agent/control-center/DeviceDiagnosticWizard";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";
import { getPrinterHomePath } from "@/lib/printerHomePaths";

interface DeviceData {
  id: string;
  device_brand: string | null;
  device_model: string | null;
  device_ip: string | null;
  device_mac: string | null;
  device_serial: string | null;
  device_info: any;
}

type DialogKey = "web" | "ssh" | "snmp" | "addr" | "jobs" | "config" | "events" | "env" | "ai" | null;

interface ToolCfg {
  key: NonNullable<DialogKey>;
  label: string;
  icon: typeof Globe;
  color: string;
  needsIp?: boolean;
}

const TOOLS: ToolCfg[] = [
  { key: "web",    label: "Web Console",    icon: Globe,             color: "text-blue-500 bg-blue-500/10",       needsIp: true },
  { key: "ssh",    label: "SSH / Telnet",   icon: Terminal,          color: "text-violet-500 bg-violet-500/10",   needsIp: true },
  { key: "snmp",   label: "SNMP Walk",      icon: Search,            color: "text-cyan-500 bg-cyan-500/10",       needsIp: true },
  { key: "addr",   label: "Rubrica",        icon: BookOpen,          color: "text-pink-500 bg-pink-500/10" },
  { key: "jobs",   label: "Job Accounting", icon: FileBarChart,      color: "text-amber-500 bg-amber-500/10" },
  { key: "config", label: "Config history", icon: HardDriveDownload, color: "text-emerald-500 bg-emerald-500/10" },
  { key: "events", label: "Eventi",         icon: Bell,              color: "text-rose-500 bg-rose-500/10" },
  { key: "env",    label: "Sensori amb.",   icon: Thermometer,       color: "text-indigo-500 bg-indigo-500/10" },
  { key: "ai",     label: "Diagnostica AI", icon: Brain,             color: "text-purple-500 bg-purple-500/10" },
];

export default function AgentCenterDeviceDetail() {
  const { deviceId } = useParams();
  const navigate = useNavigate();
  const ctx = useOutletContext<AgentCenterContext>();
  const [device, setDevice] = useState<DeviceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState<DialogKey>(null);

  useEffect(() => {
    if (!deviceId) return;
    supabase
      .from("agent_device_changes")
      .select("id, device_brand, device_model, device_ip, device_mac, device_serial, device_info")
      .eq("id", deviceId)
      .maybeSingle()
      .then(({ data }) => {
        setDevice(data as DeviceData | null);
        setLoading(false);
      });
  }, [deviceId]);

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Caricamento…</div>;
  if (!device) return <div className="p-6 text-sm text-muted-foreground">Dispositivo non trovato.</div>;

  const targetIp = device.device_ip || "";
  const agentInstanceId = ctx.agent?.id || "";
  const defaultPath = getPrinterHomePath(device.device_brand, device.device_model);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl md:text-2xl font-bold truncate">
            {device.device_brand} {device.device_model}
          </h1>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {targetIp && <Badge variant="outline" className="font-mono">{targetIp}</Badge>}
            {device.device_serial && <Badge variant="outline" className="font-mono text-[10px]">SN: {device.device_serial}</Badge>}
            {device.device_mac && <Badge variant="outline" className="font-mono text-[10px]">{device.device_mac}</Badge>}
          </div>
        </div>
      </div>

      {/* Status snapshot */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Telemetria attuale
          </CardTitle>
        </CardHeader>
        <CardContent>
          {Object.keys(device.device_info || {}).length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nessuna telemetria estesa disponibile per questo dispositivo.
            </p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {Object.entries(device.device_info || {}).slice(0, 8).map(([k, v]) => (
                <div key={k} className="rounded-md border bg-muted/30 p-3">
                  <p className="text-[10px] uppercase text-muted-foreground tracking-wide truncate">{k.replace(/_/g, " ")}</p>
                  <p className="text-sm font-medium truncate mt-1">{String(v)}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tools grid */}
      <div>
        <h2 className="text-sm font-semibold mb-3 text-muted-foreground uppercase tracking-wide">
          Strumenti del dispositivo
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {TOOLS.map((t) => {
            const disabled = t.needsIp && !targetIp;
            return (
              <button
                key={t.key}
                disabled={disabled}
                onClick={() => setOpenDialog(t.key)}
                className="text-left p-4 rounded-lg border bg-card hover:bg-muted hover:shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                <div className={`h-9 w-9 rounded-md flex items-center justify-center mb-2 ${t.color}`}>
                  <t.icon className="h-4 w-4" />
                </div>
                <p className="text-sm font-medium">{t.label}</p>
                {disabled && <p className="text-[10px] text-muted-foreground mt-1">richiede IP</p>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dialogs */}
      {agentInstanceId && (
        <>
          <PrinterWebConsoleDialog
            open={openDialog === "web"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
            defaultIp={targetIp}
            defaultPath={defaultPath}
          />
          <RemoteTerminalDialog
            open={openDialog === "ssh"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
            defaultIp={targetIp}
          />
          <SnmpWalkTool
            open={openDialog === "snmp"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
            defaultIp={targetIp}
          />
          <AddressBookManager
            open={openDialog === "addr"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
          <JobAccountingDashboard
            open={openDialog === "jobs"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
          <DeviceConfigHistory
            open={openDialog === "config"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
          <DeviceEventsTimeline
            open={openDialog === "events"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
          <EnvSensorsCharts
            open={openDialog === "env"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
          <IntelligenceDashboard
            open={openDialog === "ai"}
            onOpenChange={(v) => !v && setOpenDialog(null)}
            agentInstanceId={agentInstanceId}
          />
        </>
      )}
    </div>
  );
}

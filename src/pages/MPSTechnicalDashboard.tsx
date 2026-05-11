import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertTriangle, WifiOff, Activity, Shield, Server, ScanLine, XCircle
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";

export default function MPSTechnicalDashboard() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: agents = [] } = useQuery({
    queryKey: ["mps-tech-agents", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_instances").select("*")
        .eq("company_id", companyId).order("last_heartbeat", { ascending: false });
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: scanSessions = [] } = useQuery({
    queryKey: ["mps-tech-scans", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_scan_sessions").select("*")
        .eq("company_id", companyId).order("started_at", { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["mps-tech-alerts", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_alerts").select("*")
        .eq("company_id", companyId).is("resolved_at", null)
        .in("alert_type", ["serial_mismatch", "data_quality", "counter_decrease", "mac_changed", "device_duplicate"])
        .order("created_at", { ascending: false }).limit(50);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-tech-devices", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("mps_device_id, serial_number, product_model, ip_address, device_status, last_seen, matching_confidence, identification_source")
        .eq("company_id", companyId);
      return data || [];
    },
    enabled: !!companyId,
  });

  const failedScans = scanSessions.filter((s: any) => s.status === "error");
  const unstableAgents = agents.filter((a: any) => {
    if (!a.last_heartbeat) return true;
    return Date.now() - new Date(a.last_heartbeat).getTime() > 15 * 60 * 1000;
  });
  const lowConfidenceDevices = devices.filter((d: any) => d.matching_confidence != null && d.matching_confidence < 60);
  const noSerialDevices = devices.filter((d: any) => !d.serial_number || d.serial_number.length <= 2);

  // Scan success rate chart data (last 7 days)
  const last7 = scanSessions.filter((s: any) => Date.now() - new Date(s.started_at).getTime() < 7 * 24 * 60 * 60 * 1000);
  const dailyStats: Record<string, { date: string; success: number; error: number }> = {};
  for (const s of last7) {
    const day = new Date(s.started_at).toISOString().slice(0, 10);
    if (!dailyStats[day]) dailyStats[day] = { date: day, success: 0, error: 0 };
    if (s.status === "completed") dailyStats[day].success++;
    else dailyStats[day].error++;
  }
  const chartData = Object.values(dailyStats).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard Tecnica MPS</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Scan Fallite</p>
                <p className="text-2xl font-bold">{failedScans.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <WifiOff className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Agent Instabili</p>
                <p className="text-2xl font-bold">{unstableAgents.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Match Debole</p>
                <p className="text-2xl font-bold">{lowConfidenceDevices.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              <div>
                <p className="text-sm text-muted-foreground">Senza Seriale</p>
                <p className="text-2xl font-bold">{noSerialDevices.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Scansioni Ultimi 7 Giorni</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="success" fill="hsl(var(--primary))" name="Riuscite" />
                <Bar dataKey="error" fill="hsl(var(--destructive))" name="Fallite" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Alert Qualità Dati</CardTitle></CardHeader>
          <CardContent>
            {alerts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nessun problema di qualità dati</p>
            ) : (
              <div className="space-y-2 max-h-[200px] overflow-auto">
                {alerts.slice(0, 10).map((a: any) => (
                  <div key={a.id} className="flex items-center gap-2 text-sm">
                    <Badge variant="secondary" className="text-xs">{a.alert_type}</Badge>
                    <span className="truncate flex-1">{a.title}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Ultime Scansioni</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modalità</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>IP Tentati</TableHead>
                <TableHead>Stampanti</TableHead>
                <TableHead>Timeout SNMP</TableHead>
                <TableHead>Durata</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scanSessions.slice(0, 20).map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell><Badge variant="outline">{s.scan_mode}</Badge></TableCell>
                  <TableCell>
                    <Badge variant={s.status === "completed" ? "default" : "destructive"}>{s.status}</Badge>
                  </TableCell>
                  <TableCell>{s.ips_attempted || 0}</TableCell>
                  <TableCell>{s.printers_found || 0}</TableCell>
                  <TableCell>{s.snmp_timeouts || 0}</TableCell>
                  <TableCell className="text-xs">{s.duration_ms ? `${(s.duration_ms / 1000).toFixed(1)}s` : "—"}</TableCell>
                  <TableCell className="text-xs">
                    {formatDistanceToNow(new Date(s.started_at), { locale: it, addSuffix: true })}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

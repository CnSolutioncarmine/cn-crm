import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Monitor, Wifi, WifiOff, Printer, AlertTriangle, Building2,
  Search, Activity, Droplets, Clock
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";

function TonerMiniBar({ level, color }: { level: number | null; color: string }) {
  if (level == null) return <span className="text-xs text-muted-foreground">—</span>;
  const bg = level <= 5 ? "bg-destructive" : level <= 15 ? "bg-warning" : color;
  return (
    <div className="flex items-center gap-1 min-w-[60px]">
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full ${bg}`} style={{ width: `${Math.max(level, 2)}%` }} />
      </div>
      <span className="text-xs font-mono w-7 text-right">{level}%</span>
    </div>
  );
}

export default function MPSClientDashboard() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("overview");

  const { data: agents = [] } = useQuery({
    queryKey: ["mps-client-agents", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_instances").select("*")
        .eq("company_id", companyId).order("last_heartbeat", { ascending: false });
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-client-devices", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("*")
        .eq("company_id", companyId).order("last_seen", { ascending: false });
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["mps-client-alerts", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_alerts").select("*")
        .eq("company_id", companyId).is("resolved_at", null)
        .order("created_at", { ascending: false }).limit(50);
      return data || [];
    },
    enabled: !!companyId,
  });

  const onlineAgents = agents.filter((a: any) => a.status === "active" && a.last_heartbeat &&
    Date.now() - new Date(a.last_heartbeat).getTime() < 10 * 60 * 1000);
  const criticalAlerts = alerts.filter((a: any) => a.severity === "critical");
  const criticalToner = devices.filter((d: any) =>
    (d.toner_black != null && d.toner_black <= 5) ||
    (d.toner_cyan != null && d.toner_cyan <= 5) ||
    (d.toner_magenta != null && d.toner_magenta <= 5) ||
    (d.toner_yellow != null && d.toner_yellow <= 5)
  );

  const filteredDevices = devices.filter((d: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (d.serial_number || '').toLowerCase().includes(s) ||
      (d.product_model || '').toLowerCase().includes(s) ||
      (d.ip_address || '').toLowerCase().includes(s);
  });

  const statusData = [
    { name: "Online", value: devices.filter((d: any) => d.device_status === "online").length, color: "hsl(var(--primary))" },
    { name: "Offline", value: devices.filter((d: any) => d.device_status !== "online").length, color: "hsl(var(--destructive))" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard Cliente MPS</h1>
        <Badge variant="outline" className="gap-1">
          <Monitor className="h-3 w-3" /> {devices.length} dispositivi
        </Badge>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Wifi className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Agent Online</p>
                <p className="text-2xl font-bold">{onlineAgents.length}/{agents.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Stampanti Attive</p>
                <p className="text-2xl font-bold">{devices.filter((d: any) => d.device_status === "online").length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Alert Critici</p>
                <p className="text-2xl font-bold">{criticalAlerts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-destructive" />
              <div>
                <p className="text-sm text-muted-foreground">Toner Critici</p>
                <p className="text-2xl font-bold">{criticalToner.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Panoramica</TabsTrigger>
          <TabsTrigger value="devices">Dispositivi</TabsTrigger>
          <TabsTrigger value="alerts">Alert ({alerts.length})</TabsTrigger>
          <TabsTrigger value="agents">Agent ({agents.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Stato Dispositivi</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                      {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Alert Recenti</CardTitle></CardHeader>
              <CardContent>
                {alerts.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Nessun alert attivo</p>
                ) : (
                  <div className="space-y-2 max-h-[200px] overflow-auto">
                    {alerts.slice(0, 8).map((a: any) => (
                      <div key={a.id} className="flex items-center gap-2 text-sm">
                        <Badge variant={a.severity === "critical" ? "destructive" : "secondary"} className="text-xs">
                          {a.severity}
                        </Badge>
                        <span className="truncate flex-1">{a.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(a.created_at), { locale: it, addSuffix: true })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="devices">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4" />
                <Input placeholder="Cerca per seriale, modello o IP..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm" />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Modello</TableHead>
                    <TableHead>Seriale</TableHead>
                    <TableHead>IP</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead>Toner B</TableHead>
                    <TableHead>Toner C</TableHead>
                    <TableHead>Toner M</TableHead>
                    <TableHead>Toner Y</TableHead>
                    <TableHead>Ultimo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDevices.map((d: any) => (
                    <TableRow key={d.mps_device_id}>
                      <TableCell className="font-medium">{d.product_model || "N/A"}</TableCell>
                      <TableCell className="font-mono text-xs">{d.serial_number || "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{d.ip_address}</TableCell>
                      <TableCell>
                        <Badge variant={d.device_status === "online" ? "default" : "destructive"}>
                          {d.device_status === "online" ? <Wifi className="h-3 w-3 mr-1" /> : <WifiOff className="h-3 w-3 mr-1" />}
                          {d.device_status}
                        </Badge>
                      </TableCell>
                      <TableCell><TonerMiniBar level={d.toner_black} color="bg-foreground" /></TableCell>
                      <TableCell><TonerMiniBar level={d.toner_cyan} color="bg-cyan-500" /></TableCell>
                      <TableCell><TonerMiniBar level={d.toner_magenta} color="bg-pink-500" /></TableCell>
                      <TableCell><TonerMiniBar level={d.toner_yellow} color="bg-yellow-500" /></TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {d.last_seen ? formatDistanceToNow(new Date(d.last_seen), { locale: it, addSuffix: true }) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Gravità</TableHead>
                    <TableHead>Titolo</TableHead>
                    <TableHead>Dispositivo</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Occorrenze</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.map((a: any) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <Badge variant={a.severity === "critical" ? "destructive" : "secondary"}>{a.severity}</Badge>
                      </TableCell>
                      <TableCell>{a.title}</TableCell>
                      <TableCell className="font-mono text-xs">{a.serial_number || a.mps_device_id?.substring(0, 12)}</TableCell>
                      <TableCell className="text-xs">
                        {formatDistanceToNow(new Date(a.created_at), { locale: it, addSuffix: true })}
                      </TableCell>
                      <TableCell>{a.occurrences_count || 1}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agents">
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hostname</TableHead>
                    <TableHead>Stato</TableHead>
                    <TableHead>Versione</TableHead>
                    <TableHead>Ultimo Heartbeat</TableHead>
                    <TableHead>Aggiornamento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agents.map((a: any) => {
                    const isOnline = a.last_heartbeat && Date.now() - new Date(a.last_heartbeat).getTime() < 10 * 60 * 1000;
                    return (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">{a.hostname || "N/A"}</TableCell>
                        <TableCell>
                          <Badge variant={isOnline ? "default" : "destructive"}>
                            {isOnline ? "Online" : "Offline"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{a.agent_version || "—"}</TableCell>
                        <TableCell className="text-xs">
                          {a.last_heartbeat ? formatDistanceToNow(new Date(a.last_heartbeat), { locale: it, addSuffix: true }) : "Mai"}
                        </TableCell>
                        <TableCell>
                          {a.update_available ? (
                            <Badge variant="secondary" className="text-xs">
                              <Activity className="h-3 w-3 mr-1" /> {a.latest_version}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">Aggiornato</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

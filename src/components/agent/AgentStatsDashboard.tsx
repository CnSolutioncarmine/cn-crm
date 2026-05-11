import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Activity, Cpu, HardDrive, Wifi, WifiOff, BarChart3, Clock,
  Zap, TrendingDown, AlertTriangle
} from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, BarChart, Bar
} from "recharts";

interface AgentStatsDashboardProps {
  agent: any;
}

export default function AgentStatsDashboard({ agent }: AgentStatsDashboardProps) {
  // Parse health metrics from agent's last heartbeat or config
  const health = agent?.config?.health || agent?.health || {};
  const mqttStats = health.mqtt_stats || {};
  const discoveryStats = health.discovery_stats || {};
  const proxyStats = health.proxy_stats || {};
  const statisticsSummary = health.statistics_summary || {};

  const uptimeSeconds = health.uptime_seconds || 0;
  const uptimeHours = Math.floor(uptimeSeconds / 3600);
  const uptimeMinutes = Math.floor((uptimeSeconds % 3600) / 60);
  const uptimeDisplay = uptimeHours > 24
    ? `${Math.floor(uptimeHours / 24)}g ${uptimeHours % 24}h`
    : `${uptimeHours}h ${uptimeMinutes}m`;

  const memoryMb = health.memory_mb || 0;
  const heapMb = health.heap_used_mb || 0;
  const pendingReadings = health.pending_readings || 0;
  const pendingHeartbeats = health.pending_heartbeats || 0;
  const knownDevices = health.known_devices || 0;
  const dbSizeKb = health.db_size_kb || 0;

  // Supply trends mock from statistics_summary
  const supplyTrends = statisticsSummary.supply_trends || [];

  // Build history chart data from lifetime stats
  const lifetime = statisticsSummary || {};

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Clock className="h-3.5 w-3.5" />Uptime
            </div>
            <div className="text-xl font-bold">{uptimeDisplay}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Cpu className="h-3.5 w-3.5" />Memoria
            </div>
            <div className="text-xl font-bold">{memoryMb} MB</div>
            <div className="text-xs text-muted-foreground">Heap: {heapMb} MB</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <HardDrive className="h-3.5 w-3.5" />DB Locale
            </div>
            <div className="text-xl font-bold">{dbSizeKb < 1024 ? `${dbSizeKb} KB` : `${(dbSizeKb / 1024).toFixed(1)} MB`}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              {mqttStats.connected || health.mqtt_connected ? (
                <><Wifi className="h-3.5 w-3.5 text-green-500" />MQTT</>
              ) : (
                <><WifiOff className="h-3.5 w-3.5 text-destructive" />MQTT</>
              )}
            </div>
            <div className="text-xl font-bold">
              {mqttStats.connected || health.mqtt_connected ? (
                <Badge className="bg-green-600 text-white">Connesso</Badge>
              ) : (
                <Badge variant="destructive">Disconnesso</Badge>
              )}
            </div>
            {(mqttStats.queue_size > 0 || health.mqtt_queue > 0) && (
              <div className="text-xs text-yellow-600 mt-1">Coda: {mqttStats.queue_size || health.mqtt_queue}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <BarChart3 className="h-3.5 w-3.5" />Dispositivi
            </div>
            <div className="text-xl font-bold">{knownDevices}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Zap className="h-3.5 w-3.5" />Coda Sync
            </div>
            <div className="text-xl font-bold">{pendingReadings + pendingHeartbeats}</div>
            <div className="text-xs text-muted-foreground">
              {pendingReadings} letture, {pendingHeartbeats} heartbeat
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-3">
        <TabsList>
          <TabsTrigger value="overview"><Activity className="h-4 w-4 mr-1" />Panoramica</TabsTrigger>
          <TabsTrigger value="network"><Wifi className="h-4 w-4 mr-1" />Rete</TabsTrigger>
          <TabsTrigger value="supplies"><TrendingDown className="h-4 w-4 mr-1" />Consumabili</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Discovery Stats */}
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Discovery Engine</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Quick Scan (intervallo)</span>
                  <span className="font-mono">{discoveryStats.quick_interval_ms ? `${Math.round(discoveryStats.quick_interval_ms / 1000)}s` : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Quick Scan totali</span>
                  <span className="font-mono">{discoveryStats.quick_scans ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Full Scan totali</span>
                  <span className="font-mono">{discoveryStats.full_scans ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ultima Quick Scan</span>
                  <span className="font-mono">{discoveryStats.last_quick_duration_ms ? `${discoveryStats.last_quick_duration_ms}ms` : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Stato</span>
                  <Badge variant={discoveryStats.running ? "default" : "secondary"}>
                    {discoveryStats.running ? "Attivo" : "Fermo"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Proxy Stats */}
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Proxy (Device Web Access)</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Richieste totali</span>
                  <span className="font-mono">{proxyStats.total_requests ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cache hit rate</span>
                  <span className="font-mono">{proxyStats.cache_hit_rate || "0%"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Errori</span>
                  <span className="font-mono">{proxyStats.errors ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tempo medio risposta</span>
                  <span className="font-mono">{proxyStats.avg_response_ms ? `${proxyStats.avg_response_ms}ms` : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Dati trasferiti</span>
                  <span className="font-mono">
                    {proxyStats.bytes_transferred 
                      ? proxyStats.bytes_transferred > 1024 * 1024 
                        ? `${(proxyStats.bytes_transferred / 1024 / 1024).toFixed(1)} MB`
                        : `${Math.round(proxyStats.bytes_transferred / 1024)} KB`
                      : "0 KB"}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Lifetime Stats */}
            <Card className="md:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-sm">Statistiche Lifetime</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground text-xs">Scansioni totali</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_scans ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Dispositivi scoperti</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_devices_discovered ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Letture inviate</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_readings_sent ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Alert generati</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_alerts_generated ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Pacchetti SNMP</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_snmp_packets ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Scraping HTTP</div>
                    <div className="text-lg font-bold font-mono">{lifetime.total_http_scrapes ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Errori totali</div>
                    <div className="text-lg font-bold font-mono text-destructive">{lifetime.total_errors ?? 0}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Byte sincronizzati</div>
                    <div className="text-lg font-bold font-mono">
                      {lifetime.total_bytes_synced 
                        ? `${(lifetime.total_bytes_synced / 1024 / 1024).toFixed(1)} MB`
                        : "0 MB"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* NETWORK TAB */}
        <TabsContent value="network">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">MQTT / Comunicazione</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messaggi pubblicati</span>
                  <span className="font-mono">{mqttStats.messages_published ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messaggi ricevuti</span>
                  <span className="font-mono">{mqttStats.messages_received ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Comandi processati</span>
                  <span className="font-mono">{mqttStats.commands_processed ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Riconnessioni</span>
                  <span className="font-mono">{mqttStats.reconnections ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Ultimo invio</span>
                  <span className="font-mono text-xs">{mqttStats.last_publish_at || "—"}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Coda Sync (HTTP Fallback)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Letture pendenti</span>
                    <span className="font-mono">{pendingReadings}</span>
                  </div>
                  <Progress value={Math.min(pendingReadings * 10, 100)} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Heartbeat pendenti</span>
                    <span className="font-mono">{pendingHeartbeats}</span>
                  </div>
                  <Progress value={Math.min(pendingHeartbeats * 20, 100)} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Sessioni pendenti</span>
                    <span className="font-mono">{health.pending_sessions ?? 0}</span>
                  </div>
                  <Progress value={Math.min((health.pending_sessions || 0) * 20, 100)} className="h-2" />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* SUPPLY TRENDS TAB */}
        <TabsContent value="supplies">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                Previsioni Consumabili (da StatisticsEngine)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {supplyTrends.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <BarChart3 className="h-12 w-12 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Nessun trend disponibile. L'agent deve raccogliere dati per almeno 24h.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {supplyTrends.map((trend: any, i: number) => (
                    <div key={i} className={`flex items-center justify-between p-3 rounded-lg border ${
                      trend.estimated_days_remaining <= 7 ? "border-destructive/50 bg-destructive/5" :
                      trend.estimated_days_remaining <= 30 ? "border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10" : ""
                    }`}>
                      <div className="flex items-center gap-3">
                        {trend.estimated_days_remaining <= 7 && <AlertTriangle className="h-4 w-4 text-destructive" />}
                        <div>
                          <div className="text-sm font-medium">{trend.ip}</div>
                          <div className="text-xs text-muted-foreground capitalize">
                            Toner {trend.color} — Livello: {trend.current_level}%
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold">
                          {trend.estimated_days_remaining} giorni
                        </div>
                        <div className="text-xs text-muted-foreground">
                          ~{trend.consumption_rate_per_day}%/giorno
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

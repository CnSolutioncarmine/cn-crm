import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Shield, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  TrendingUp,
  Calendar,
  Target,
  Timer
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { cn } from "@/lib/utils";

interface FleetSLAMonitoringProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

interface SLAMetric {
  name: string;
  target: number;
  current: number;
  unit: string;
  trend: "up" | "down" | "stable";
  status: "met" | "at-risk" | "breached";
}

interface ClientSLA {
  clientName: string;
  deviceCount: number;
  uptimePercent: number;
  avgResponseTime: number;
  slaScore: number;
  status: "excellent" | "good" | "warning" | "critical";
}

export function FleetSLAMonitoring({ devices, isLoading }: FleetSLAMonitoringProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<"week" | "month" | "quarter">("month");

  // Calculate SLA metrics based on device data
  const calculateSLAMetrics = (): SLAMetric[] => {
    const totalDevices = devices.length;
    const onlineDevices = devices.filter(d => !d.is_offline).length;
    const uptimePercent = totalDevices > 0 ? (onlineDevices / totalDevices) * 100 : 0;

    // Simulated metrics based on device status
    const criticalToner = devices.filter(d => {
      const minToner = Math.min(
        d.toner_black ?? 100,
        d.toner_cyan ?? 100,
        d.toner_magenta ?? 100,
        d.toner_yellow ?? 100
      );
      return minToner < 10;
    }).length;

    const responseRate = totalDevices > 0 ? ((totalDevices - criticalToner) / totalDevices) * 100 : 100;

    return [
      {
        name: "Uptime Flotta",
        target: 99.5,
        current: Math.round(uptimePercent * 10) / 10,
        unit: "%",
        trend: uptimePercent >= 99 ? "up" : uptimePercent >= 95 ? "stable" : "down",
        status: uptimePercent >= 99.5 ? "met" : uptimePercent >= 95 ? "at-risk" : "breached"
      },
      {
        name: "Tempo Risposta Toner",
        target: 24,
        current: criticalToner > 5 ? 36 : criticalToner > 0 ? 18 : 12,
        unit: "ore",
        trend: criticalToner <= 2 ? "up" : criticalToner <= 5 ? "stable" : "down",
        status: criticalToner <= 2 ? "met" : criticalToner <= 5 ? "at-risk" : "breached"
      },
      {
        name: "Tasso Risoluzione",
        target: 95,
        current: Math.round(responseRate * 10) / 10,
        unit: "%",
        trend: responseRate >= 95 ? "up" : responseRate >= 85 ? "stable" : "down",
        status: responseRate >= 95 ? "met" : responseRate >= 85 ? "at-risk" : "breached"
      },
      {
        name: "Disponibilità Consumabili",
        target: 98,
        current: 96.5,
        unit: "%",
        trend: "stable",
        status: "at-risk"
      }
    ];
  };

  // Calculate SLA by client
  const calculateClientSLAs = (): ClientSLA[] => {
    const clientMap = new Map<string, FleetDevice[]>();
    
    devices.forEach(device => {
      const clientName = device.customer_description || device.client_name || "Sconosciuto";
      if (!clientMap.has(clientName)) {
        clientMap.set(clientName, []);
      }
      clientMap.get(clientName)!.push(device);
    });

    const clientSLAs: ClientSLA[] = [];
    
    clientMap.forEach((clientDevices, clientName) => {
      const online = clientDevices.filter(d => !d.is_offline).length;
      const uptimePercent = (online / clientDevices.length) * 100;
      
      // Simulate response time based on toner status
      const criticalCount = clientDevices.filter(d => {
        const minToner = Math.min(
          d.toner_black ?? 100,
          d.toner_cyan ?? 100,
          d.toner_magenta ?? 100,
          d.toner_yellow ?? 100
        );
        return minToner < 10;
      }).length;
      
      const avgResponseTime = criticalCount > 0 ? 18 + criticalCount * 4 : 8;
      
      // Calculate SLA score
      const uptimeScore = uptimePercent >= 99 ? 100 : uptimePercent >= 95 ? 80 : uptimePercent >= 90 ? 60 : 40;
      const responseScore = avgResponseTime <= 12 ? 100 : avgResponseTime <= 24 ? 80 : avgResponseTime <= 36 ? 60 : 40;
      const slaScore = Math.round((uptimeScore * 0.6 + responseScore * 0.4));
      
      let status: ClientSLA["status"] = "excellent";
      if (slaScore < 60) status = "critical";
      else if (slaScore < 75) status = "warning";
      else if (slaScore < 90) status = "good";

      clientSLAs.push({
        clientName,
        deviceCount: clientDevices.length,
        uptimePercent: Math.round(uptimePercent * 10) / 10,
        avgResponseTime,
        slaScore,
        status
      });
    });

    return clientSLAs.sort((a, b) => b.slaScore - a.slaScore).slice(0, 10);
  };

  const slaMetrics = calculateSLAMetrics();
  const clientSLAs = calculateClientSLAs();

  // Calculate overall SLA compliance
  const overallCompliance = slaMetrics.filter(m => m.status === "met").length / slaMetrics.length * 100;

  const getStatusColor = (status: SLAMetric["status"]) => {
    switch (status) {
      case "met": return "text-green-600 bg-green-100";
      case "at-risk": return "text-amber-600 bg-amber-100";
      case "breached": return "text-red-600 bg-red-100";
    }
  };

  const getClientStatusColor = (status: ClientSLA["status"]) => {
    switch (status) {
      case "excellent": return "bg-green-500";
      case "good": return "bg-blue-500";
      case "warning": return "bg-amber-500";
      case "critical": return "bg-red-500";
    }
  };

  const getTrendIcon = (trend: SLAMetric["trend"]) => {
    switch (trend) {
      case "up": return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "down": return <TrendingUp className="h-4 w-4 text-red-500 rotate-180" />;
      case "stable": return <div className="h-4 w-4 flex items-center"><div className="w-full h-0.5 bg-muted-foreground" /></div>;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-6 h-32 bg-muted" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Monitoraggio SLA</h3>
        </div>
        <div className="flex gap-2">
          {(["week", "month", "quarter"] as const).map(period => (
            <Button
              key={period}
              variant={selectedPeriod === period ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedPeriod(period)}
            >
              {period === "week" ? "Settimana" : period === "month" ? "Mese" : "Trimestre"}
            </Button>
          ))}
        </div>
      </div>

      {/* Overall SLA Score */}
      <Card className="border-2 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Conformità SLA Complessiva</p>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-4xl font-bold">{Math.round(overallCompliance)}%</span>
                <Badge variant={overallCompliance >= 75 ? "default" : "destructive"}>
                  {overallCompliance >= 90 ? "Eccellente" : overallCompliance >= 75 ? "Buono" : "Da Migliorare"}
                </Badge>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Metriche Rispettate</p>
              <p className="text-2xl font-semibold">
                {slaMetrics.filter(m => m.status === "met").length}/{slaMetrics.length}
              </p>
            </div>
          </div>
          <Progress 
            value={overallCompliance} 
            className="mt-4 h-3"
          />
        </CardContent>
      </Card>

      {/* SLA Metrics Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {slaMetrics.map((metric, idx) => (
          <Card key={idx}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">{metric.name}</CardTitle>
                {getTrendIcon(metric.trend)}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div>
                  <span className="text-2xl font-bold">{metric.current}</span>
                  <span className="text-sm text-muted-foreground ml-1">{metric.unit}</span>
                </div>
                <Badge className={cn("text-xs", getStatusColor(metric.status))}>
                  {metric.status === "met" ? "Raggiunto" : metric.status === "at-risk" ? "A Rischio" : "Violato"}
                </Badge>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <Target className="h-3 w-3" />
                <span>Target: {metric.target}{metric.unit}</span>
              </div>
              <Progress 
                value={Math.min((metric.current / metric.target) * 100, 100)}
                className="mt-2"
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Client SLA Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            SLA per Cliente
          </CardTitle>
          <CardDescription>
            Performance SLA per ciascun cliente nell'ultimo {selectedPeriod === "week" ? "settimana" : selectedPeriod === "month" ? "mese" : "trimestre"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {clientSLAs.map((client, idx) => (
              <div 
                key={idx} 
                className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
              >
                <div className={cn("w-2 h-10 rounded-full", getClientStatusColor(client.status))} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{client.clientName}</p>
                  <p className="text-sm text-muted-foreground">{client.deviceCount} dispositivi</p>
                </div>
                <div className="text-center px-4">
                  <p className="text-sm text-muted-foreground">Uptime</p>
                  <p className="font-semibold">{client.uptimePercent}%</p>
                </div>
                <div className="text-center px-4">
                  <p className="text-sm text-muted-foreground">Resp. Time</p>
                  <p className="font-semibold">{client.avgResponseTime}h</p>
                </div>
                <div className="text-center px-4">
                  <p className="text-sm text-muted-foreground">Score SLA</p>
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-lg">{client.slaScore}</span>
                    {client.slaScore >= 90 ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : client.slaScore >= 75 ? (
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                </div>
              </div>
            ))}
            {clientSLAs.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                Nessun dato SLA disponibile
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* SLA Alerts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Violazioni SLA Recenti
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {slaMetrics.filter(m => m.status === "breached").length > 0 ? (
              slaMetrics.filter(m => m.status === "breached").map((metric, idx) => (
                <div key={idx} className="flex items-center gap-3 p-3 rounded-lg border border-red-200 bg-red-50">
                  <XCircle className="h-5 w-5 text-red-500" />
                  <div className="flex-1">
                    <p className="font-medium">{metric.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Attuale: {metric.current}{metric.unit} | Target: {metric.target}{metric.unit}
                    </p>
                  </div>
                  <Badge variant="destructive">Violato</Badge>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-3 p-4 rounded-lg border border-green-200 bg-green-50">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <p className="text-green-700">Nessuna violazione SLA nel periodo selezionato</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

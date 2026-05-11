import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { 
  Activity, 
  Heart, 
  AlertTriangle, 
  CheckCircle2,
  XCircle,
  Zap,
  ThermometerSun,
  Printer
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { cn } from "@/lib/utils";

interface FleetHealthScoreProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

interface DeviceHealth {
  device: FleetDevice;
  overallScore: number;
  connectivityScore: number;
  tonerScore: number;
  usageScore: number;
  ageScore: number;
  status: "excellent" | "good" | "fair" | "poor" | "critical";
  issues: string[];
}

export function FleetHealthScore({ devices, isLoading }: FleetHealthScoreProps) {
  
  const calculateDeviceHealth = (device: FleetDevice): DeviceHealth => {
    const issues: string[] = [];
    
    // Connectivity Score (0-100)
    let connectivityScore = device.is_offline ? 0 : 100;
    if (device.is_offline) issues.push("Dispositivo offline");
    
    // Toner Score (0-100) - based on minimum toner level
    const tonerLevels = [
      device.toner_black,
      device.toner_cyan,
      device.toner_magenta,
      device.toner_yellow
    ].filter(l => l !== null && l !== undefined) as number[];
    
    let tonerScore = 100;
    if (tonerLevels.length > 0) {
      const minToner = Math.min(...tonerLevels);
      tonerScore = minToner;
      if (minToner < 10) issues.push("Toner critico");
      else if (minToner < 20) issues.push("Toner basso");
    }
    
    // Usage Score (0-100) - based on monthly pages vs expected
    const monthlyPages = ((device.counter_mono || 0) + (device.counter_color || 0)) / 12;
    const expectedPages = 3000; // Average expected pages/month
    let usageScore = 100;
    if (monthlyPages > expectedPages * 1.5) {
      usageScore = 60;
      issues.push("Utilizzo elevato");
    } else if (monthlyPages > expectedPages * 1.2) {
      usageScore = 80;
    } else if (monthlyPages < expectedPages * 0.1) {
      usageScore = 70;
      issues.push("Utilizzo molto basso");
    }
    
    // Age Score (simulated - based on counters as proxy for age)
    const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);
    let ageScore = 100;
    if (totalPages > 500000) {
      ageScore = 50;
      issues.push("Dispositivo ad alto utilizzo");
    } else if (totalPages > 300000) {
      ageScore = 70;
    } else if (totalPages > 100000) {
      ageScore = 85;
    }
    
    // Device status issues
    if (device.device_status && device.device_status.toLowerCase().includes("error")) {
      issues.push("Errore dispositivo");
    }
    
    // Calculate overall score (weighted average)
    const overallScore = Math.round(
      connectivityScore * 0.35 +
      tonerScore * 0.25 +
      usageScore * 0.20 +
      ageScore * 0.20
    );
    
    // Determine status
    let status: DeviceHealth["status"] = "excellent";
    if (overallScore < 40) status = "critical";
    else if (overallScore < 60) status = "poor";
    else if (overallScore < 75) status = "fair";
    else if (overallScore < 90) status = "good";
    
    return {
      device,
      overallScore,
      connectivityScore,
      tonerScore,
      usageScore,
      ageScore,
      status,
      issues
    };
  };

  const deviceHealthData = useMemo(() => {
    return devices.map(calculateDeviceHealth).sort((a, b) => a.overallScore - b.overallScore);
  }, [devices]);

  const fleetHealthScore = useMemo(() => {
    if (deviceHealthData.length === 0) return 0;
    const sum = deviceHealthData.reduce((acc, d) => acc + d.overallScore, 0);
    return Math.round(sum / deviceHealthData.length);
  }, [deviceHealthData]);

  const healthDistribution = useMemo(() => {
    const dist = { excellent: 0, good: 0, fair: 0, poor: 0, critical: 0 };
    deviceHealthData.forEach(d => dist[d.status]++);
    return dist;
  }, [deviceHealthData]);

  const getStatusColor = (status: DeviceHealth["status"]) => {
    switch (status) {
      case "excellent": return "bg-green-500";
      case "good": return "bg-blue-500";
      case "fair": return "bg-amber-500";
      case "poor": return "bg-orange-500";
      case "critical": return "bg-red-500";
    }
  };

  const getStatusBadge = (status: DeviceHealth["status"]) => {
    switch (status) {
      case "excellent": return <Badge className="bg-green-100 text-green-700">Eccellente</Badge>;
      case "good": return <Badge className="bg-blue-100 text-blue-700">Buono</Badge>;
      case "fair": return <Badge className="bg-amber-100 text-amber-700">Discreto</Badge>;
      case "poor": return <Badge className="bg-orange-100 text-orange-700">Scarso</Badge>;
      case "critical": return <Badge className="bg-red-100 text-red-700">Critico</Badge>;
    }
  };

  const getScoreIcon = (score: number) => {
    if (score >= 90) return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    if (score >= 75) return <CheckCircle2 className="h-4 w-4 text-blue-500" />;
    if (score >= 60) return <AlertTriangle className="h-4 w-4 text-amber-500" />;
    return <XCircle className="h-4 w-4 text-red-500" />;
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map(i => (
          <Card key={i} className="animate-pulse">
            <CardContent className="pt-6 h-40 bg-muted" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Fleet Health Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              Health Score Flotta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center">
              <div className="relative w-32 h-32">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    className="text-muted"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    stroke="currentColor"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${fleetHealthScore * 3.52} 352`}
                    className={cn(
                      fleetHealthScore >= 80 ? "text-green-500" :
                      fleetHealthScore >= 60 ? "text-amber-500" : "text-red-500"
                    )}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-3xl font-bold">{fleetHealthScore}</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {fleetHealthScore >= 80 ? "Flotta in ottima salute" :
                 fleetHealthScore >= 60 ? "Alcuni dispositivi richiedono attenzione" :
                 "Intervento necessario"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Distribuzione Salute
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "Eccellente", key: "excellent" as const, color: "bg-green-500" },
                { label: "Buono", key: "good" as const, color: "bg-blue-500" },
                { label: "Discreto", key: "fair" as const, color: "bg-amber-500" },
                { label: "Scarso", key: "poor" as const, color: "bg-orange-500" },
                { label: "Critico", key: "critical" as const, color: "bg-red-500" },
              ].map(item => (
                <div key={item.key} className="flex items-center gap-3">
                  <div className={cn("w-3 h-3 rounded-full", item.color)} />
                  <span className="text-sm w-20">{item.label}</span>
                  <div className="flex-1">
                    <Progress 
                      value={devices.length > 0 ? (healthDistribution[item.key] / devices.length) * 100 : 0}
                      className="h-2"
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right">
                    {healthDistribution[item.key]}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Devices Requiring Attention */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Dispositivi che Richiedono Attenzione
          </CardTitle>
          <CardDescription>
            Dispositivi con score inferiore a 75 o con problemi attivi
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {deviceHealthData
              .filter(d => d.overallScore < 75 || d.issues.length > 0)
              .slice(0, 10)
              .map((health, idx) => (
                <div 
                  key={idx}
                  className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className={cn("w-2 h-12 rounded-full", getStatusColor(health.status))} />
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <Printer className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {health.device.product_model || health.device.serial_number}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {health.device.customer_description || health.device.client_name}
                    </p>
                  </div>
                  <div className="hidden md:flex items-center gap-4">
                    <div className="text-center" title="Connettività">
                      <Zap className="h-4 w-4 mx-auto text-muted-foreground" />
                      <span className="text-xs">{health.connectivityScore}</span>
                    </div>
                    <div className="text-center" title="Toner">
                      <ThermometerSun className="h-4 w-4 mx-auto text-muted-foreground" />
                      <span className="text-xs">{health.tonerScore}</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center gap-1">
                      {getScoreIcon(health.overallScore)}
                      <span className="font-bold text-lg">{health.overallScore}</span>
                    </div>
                  </div>
                  {getStatusBadge(health.status)}
                </div>
              ))}
            {deviceHealthData.filter(d => d.overallScore < 75 || d.issues.length > 0).length === 0 && (
              <div className="flex items-center gap-3 p-4 rounded-lg border border-green-200 bg-green-50">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                <p className="text-green-700">Tutti i dispositivi sono in buone condizioni</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

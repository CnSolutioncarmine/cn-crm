import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  TrendingUp,
  Package,
  Wrench,
  Timer,
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { cn } from "@/lib/utils";

interface FleetLifecycleTabProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

interface LifecycleCategory {
  label: string;
  range: string;
  count: number;
  color: string;
  status: "good" | "warning" | "critical";
}

export function FleetLifecycleTab({ devices, isLoading }: FleetLifecycleTabProps) {
  // Calculate device age based on counters (estimation)
  const deviceAgeData = useMemo(() => {
    const categories: LifecycleCategory[] = [
      { label: "Nuovo", range: "0-50k pagine", count: 0, color: "hsl(var(--chart-1))", status: "good" },
      { label: "Giovane", range: "50k-150k pagine", count: 0, color: "hsl(var(--chart-2))", status: "good" },
      { label: "Maturo", range: "150k-300k pagine", count: 0, color: "hsl(var(--chart-3))", status: "warning" },
      { label: "Anziano", range: "300k-500k pagine", count: 0, color: "hsl(var(--chart-4))", status: "warning" },
      { label: "Fine Vita", range: ">500k pagine", count: 0, color: "hsl(var(--destructive))", status: "critical" },
    ];

    devices.forEach((device) => {
      const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);
      
      if (totalPages < 50000) categories[0].count++;
      else if (totalPages < 150000) categories[1].count++;
      else if (totalPages < 300000) categories[2].count++;
      else if (totalPages < 500000) categories[3].count++;
      else categories[4].count++;
    });

    return categories;
  }, [devices]);

  // Devices requiring attention
  const devicesNeedingAttention = useMemo(() => {
    return devices
      .map((device) => {
        const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);
        const issues: string[] = [];
        let score = 100;

        // Check page count (lifecycle)
        if (totalPages > 500000) {
          issues.push("Fine vita imminente");
          score -= 40;
        } else if (totalPages > 300000) {
          issues.push("Dispositivo anziano");
          score -= 20;
        }

        // Check toner levels
        const minToner = Math.min(
          ...[device.toner_black, device.toner_cyan, device.toner_magenta, device.toner_yellow].filter(
            (l) => l !== null
          ) as number[]
        );
        if (isFinite(minToner) && minToner < 10) {
          issues.push("Toner critico");
          score -= 25;
        }

        // Check offline status
        if (device.is_offline) {
          issues.push("Offline");
          score -= 15;
        }

        return {
          ...device,
          totalPages,
          issues,
          healthScore: Math.max(0, score),
        };
      })
      .filter((d) => d.issues.length > 0)
      .sort((a, b) => a.healthScore - b.healthScore)
      .slice(0, 10);
  }, [devices]);

  // Usage by model
  const usageByModel = useMemo(() => {
    const modelMap = new Map<string, { count: number; totalPages: number; avgPages: number }>();

    devices.forEach((device) => {
      const model = device.product_model || "Sconosciuto";
      const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);

      const existing = modelMap.get(model) || { count: 0, totalPages: 0, avgPages: 0 };
      existing.count++;
      existing.totalPages += totalPages;
      existing.avgPages = Math.round(existing.totalPages / existing.count);
      modelMap.set(model, existing);
    });

    return Array.from(modelMap.entries())
      .map(([model, data]) => ({
        model: model.length > 20 ? model.substring(0, 20) + "..." : model,
        ...data,
      }))
      .sort((a, b) => b.avgPages - a.avgPages)
      .slice(0, 8);
  }, [devices]);

  // Replacement recommendations
  const replacementRecommendations = useMemo(() => {
    return devices
      .filter((device) => {
        const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);
        return totalPages > 400000;
      })
      .map((device) => {
        const totalPages = (device.counter_mono || 0) + (device.counter_color || 0);
        const lifecyclePercent = Math.min(100, (totalPages / 500000) * 100);
        
        return {
          ...device,
          totalPages,
          lifecyclePercent,
          priority: lifecyclePercent > 100 ? "critical" : lifecyclePercent > 80 ? "high" : "medium",
        };
      })
      .sort((a, b) => b.lifecyclePercent - a.lifecyclePercent);
  }, [devices]);

  const getStatusIcon = (status: LifecycleCategory["status"]) => {
    switch (status) {
      case "good":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "warning":
        return <Clock className="h-4 w-4 text-amber-500" />;
      case "critical":
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <Package className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{deviceAgeData[0].count + deviceAgeData[1].count}</p>
                <p className="text-xs text-muted-foreground">Dispositivi Giovani</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Timer className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{deviceAgeData[2].count + deviceAgeData[3].count}</p>
                <p className="text-xs text-muted-foreground">In Maturità</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-2xl font-bold">{deviceAgeData[4].count}</p>
                <p className="text-xs text-muted-foreground">Fine Vita</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Wrench className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{replacementRecommendations.length}</p>
                <p className="text-xs text-muted-foreground">Da Sostituire</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lifecycle Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Distribuzione Ciclo di Vita
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deviceAgeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="label"
                  >
                    {deviceAgeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [`${value} dispositivi`, ""]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2">
              {deviceAgeData.map((cat) => (
                <div key={cat.label} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(cat.status)}
                    <span>{cat.label}</span>
                    <span className="text-xs text-muted-foreground">({cat.range})</span>
                  </div>
                  <Badge variant="outline">{cat.count}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Usage by Model */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Utilizzo Medio per Modello
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usageByModel} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    type="number" 
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  />
                  <YAxis 
                    type="category" 
                    dataKey="model" 
                    width={100}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(value: number) => [value.toLocaleString() + " pagine", "Media"]}
                  />
                  <Bar dataKey="avgPages" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Replacement Recommendations */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <RefreshCw className="h-4 w-4" />
            Raccomandazioni Sostituzione
          </CardTitle>
        </CardHeader>
        <CardContent>
          {replacementRecommendations.length > 0 ? (
            <ScrollArea className="h-[300px]">
              <div className="space-y-3">
                {replacementRecommendations.map((device) => (
                  <div
                    key={device.id}
                    className="p-4 rounded-lg border hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{device.product_model}</p>
                        <p className="text-sm text-muted-foreground">
                          {device.serial_number} • {device.customer_description}
                        </p>
                      </div>
                      <Badge
                        variant={device.priority === "critical" ? "destructive" : "secondary"}
                        className={cn(
                          device.priority === "high" && "bg-amber-500",
                          device.priority === "medium" && "bg-blue-500"
                        )}
                      >
                        {device.priority === "critical"
                          ? "Urgente"
                          : device.priority === "high"
                          ? "Alta"
                          : "Media"}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Ciclo di vita</span>
                        <span className="font-medium">{device.totalPages.toLocaleString()} pagine</span>
                      </div>
                      <Progress
                        value={Math.min(100, device.lifecyclePercent)}
                        className={cn(
                          "h-2",
                          device.lifecyclePercent > 100 && "[&>div]:bg-destructive",
                          device.lifecyclePercent > 80 && device.lifecyclePercent <= 100 && "[&>div]:bg-amber-500"
                        )}
                      />
                      <p className="text-xs text-muted-foreground">
                        {device.lifecyclePercent > 100
                          ? "Superato ciclo di vita consigliato"
                          : `${(100 - device.lifecyclePercent).toFixed(0)}% ciclo di vita rimanente`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500 opacity-50" />
              <p>Nessun dispositivo richiede sostituzione immediata</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

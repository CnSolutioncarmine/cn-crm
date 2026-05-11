import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  DollarSign, 
  TrendingDown, 
  TrendingUp,
  PieChart,
  BarChart3,
  Calculator,
  Printer,
  FileText,
  Package,
  Wrench,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";
import { FleetDevice, FleetStats } from "@/hooks/useMPSFleetStats";
import { cn } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
  Area,
  AreaChart
} from "recharts";

interface FleetCostAnalysisProps {
  devices: FleetDevice[];
  stats: FleetStats;
  isLoading?: boolean;
}

interface CostCategory {
  name: string;
  amount: number;
  percentage: number;
  trend: number;
  color: string;
}

interface DeviceTCO {
  device: FleetDevice;
  monthlyTonerCost: number;
  monthlyMaintenanceCost: number;
  monthlyDepreciation: number;
  costPerPage: number;
  totalMonthlyCost: number;
}

export function FleetCostAnalysis({ devices, stats, isLoading }: FleetCostAnalysisProps) {
  const [selectedView, setSelectedView] = useState<"overview" | "tco" | "trends">("overview");

  // Calculate cost data
  const costData = useMemo(() => {
    const totalPages = stats.totalPages || 1;
    
    // Simulated cost calculations (in a real app, these would come from actual data)
    const tonerCostPerPage = 0.015; // €0.015 per page average
    const maintenanceCostPerDevice = 25; // €25/month average
    const depreciationPerDevice = 50; // €50/month average depreciation
    
    const monthlyTonerCost = totalPages * tonerCostPerPage / 12;
    const monthlyMaintenanceCost = devices.length * maintenanceCostPerDevice;
    const monthlyDepreciation = devices.length * depreciationPerDevice;
    const monthlyTotalCost = monthlyTonerCost + monthlyMaintenanceCost + monthlyDepreciation;

    return {
      monthlyTonerCost,
      monthlyMaintenanceCost,
      monthlyDepreciation,
      monthlyTotalCost,
      costPerPage: totalPages > 0 ? (monthlyTotalCost * 12) / totalPages : 0,
      averageCostPerDevice: devices.length > 0 ? monthlyTotalCost / devices.length : 0
    };
  }, [devices, stats]);

  // Cost categories for pie chart
  const costCategories: CostCategory[] = [
    {
      name: "Toner e Consumabili",
      amount: costData.monthlyTonerCost,
      percentage: (costData.monthlyTonerCost / costData.monthlyTotalCost) * 100 || 0,
      trend: -3.5,
      color: "#3b82f6"
    },
    {
      name: "Manutenzione",
      amount: costData.monthlyMaintenanceCost,
      percentage: (costData.monthlyMaintenanceCost / costData.monthlyTotalCost) * 100 || 0,
      trend: 2.1,
      color: "#10b981"
    },
    {
      name: "Ammortamento",
      amount: costData.monthlyDepreciation,
      percentage: (costData.monthlyDepreciation / costData.monthlyTotalCost) * 100 || 0,
      trend: 0,
      color: "#8b5cf6"
    }
  ];

  // Calculate TCO per device
  const deviceTCOs: DeviceTCO[] = useMemo(() => {
    return devices.map(device => {
      const monthlyPages = ((device.counter_mono || 0) + (device.counter_color || 0)) / 12;
      const tonerCost = monthlyPages * 0.015;
      const maintenanceCost = device.is_offline ? 50 : 25;
      const depreciation = 50;
      const totalCost = tonerCost + maintenanceCost + depreciation;
      const costPerPage = monthlyPages > 0 ? totalCost / monthlyPages : 0;

      return {
        device,
        monthlyTonerCost: tonerCost,
        monthlyMaintenanceCost: maintenanceCost,
        monthlyDepreciation: depreciation,
        costPerPage,
        totalMonthlyCost: totalCost
      };
    }).sort((a, b) => b.totalMonthlyCost - a.totalMonthlyCost);
  }, [devices]);

  // Monthly trend data (simulated)
  const trendData = [
    { month: "Gen", toner: 2400, manutenzione: 1800, totale: 4200 },
    { month: "Feb", toner: 2200, manutenzione: 1750, totale: 3950 },
    { month: "Mar", toner: 2600, manutenzione: 1900, totale: 4500 },
    { month: "Apr", toner: 2350, manutenzione: 1800, totale: 4150 },
    { month: "Mag", toner: 2500, manutenzione: 1850, totale: 4350 },
    { month: "Giu", toner: 2300, manutenzione: 1750, totale: 4050 },
  ];

  // Cost by client
  const costByClient = useMemo(() => {
    const clientCosts = new Map<string, number>();
    
    deviceTCOs.forEach(tco => {
      const clientName = tco.device.customer_description || tco.device.client_name || "Altro";
      const current = clientCosts.get(clientName) || 0;
      clientCosts.set(clientName, current + tco.totalMonthlyCost);
    });

    return Array.from(clientCosts.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [deviceTCOs]);

  const COLORS = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#84cc16"];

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
      {/* View Selector */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Analisi Costi</h3>
        </div>
        <div className="flex gap-2">
          {(["overview", "tco", "trends"] as const).map(view => (
            <Button
              key={view}
              variant={selectedView === view ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedView(view)}
            >
              {view === "overview" ? "Panoramica" : view === "tco" ? "TCO Dispositivi" : "Trend"}
            </Button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Costo Mensile Totale
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                €{costData.monthlyTotalCost.toLocaleString("it-IT", { maximumFractionDigits: 0 })}
              </span>
              <Badge variant="outline" className="text-green-600">
                <TrendingDown className="h-3 w-3 mr-1" />
                -2.3%
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Costo per Pagina
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                €{costData.costPerPage.toFixed(4)}
              </span>
              <Badge variant="outline" className="text-amber-600">
                <TrendingUp className="h-3 w-3 mr-1" />
                +0.5%
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Costo Medio/Dispositivo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold">
                €{costData.averageCostPerDevice.toLocaleString("it-IT", { maximumFractionDigits: 0 })}
              </span>
              <span className="text-sm text-muted-foreground">/mese</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Risparmio Stimato
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-green-600">
                €{Math.round(costData.monthlyTotalCost * 0.08).toLocaleString("it-IT")}
              </span>
              <span className="text-sm text-muted-foreground">/mese</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {selectedView === "overview" && (
        <>
          {/* Cost Distribution */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <PieChart className="h-5 w-5" />
                  Distribuzione Costi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie>
                      <Pie
                        data={costCategories}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="amount"
                      >
                        {costCategories.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value: number) => `€${value.toLocaleString("it-IT", { maximumFractionDigits: 0 })}`}
                      />
                      <Legend />
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Costi per Cliente
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={costByClient} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" tickFormatter={(v) => `€${v}`} />
                      <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(value: number) => `€${value.toLocaleString("it-IT")}`} />
                      <Bar dataKey="value" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Cost Categories Detail */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Dettaglio Categorie di Costo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {costCategories.map((category, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="font-medium">{category.name}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-semibold">
                          €{category.amount.toLocaleString("it-IT", { maximumFractionDigits: 0 })}
                        </span>
                        <Badge 
                          variant="outline"
                          className={cn(
                            "min-w-[70px] justify-center",
                            category.trend < 0 ? "text-green-600" : category.trend > 0 ? "text-red-600" : ""
                          )}
                        >
                          {category.trend > 0 ? (
                            <ArrowUpRight className="h-3 w-3 mr-1" />
                          ) : category.trend < 0 ? (
                            <ArrowDownRight className="h-3 w-3 mr-1" />
                          ) : null}
                          {category.trend > 0 ? "+" : ""}{category.trend}%
                        </Badge>
                      </div>
                    </div>
                    <Progress value={category.percentage} className="h-2" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {selectedView === "tco" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              TCO per Dispositivo
            </CardTitle>
            <CardDescription>
              Costo totale di proprietà mensile per ogni dispositivo
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {deviceTCOs.slice(0, 15).map((tco, idx) => (
                <div 
                  key={idx}
                  className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                    <Printer className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {tco.device.product_model || tco.device.serial_number}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {tco.device.customer_description || tco.device.client_name}
                    </p>
                  </div>
                  <div className="hidden md:flex items-center gap-6 text-sm">
                    <div className="text-center">
                      <p className="text-muted-foreground">Toner</p>
                      <p className="font-medium">€{tco.monthlyTonerCost.toFixed(0)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-muted-foreground">Manut.</p>
                      <p className="font-medium">€{tco.monthlyMaintenanceCost.toFixed(0)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-muted-foreground">€/pag</p>
                      <p className="font-medium">€{tco.costPerPage.toFixed(4)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg">
                      €{tco.totalMonthlyCost.toFixed(0)}
                    </p>
                    <p className="text-xs text-muted-foreground">/mese</p>
                  </div>
                </div>
              ))}
              {deviceTCOs.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  Nessun dispositivo disponibile
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedView === "trends" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Trend Costi Mensili
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(v) => `€${v}`} />
                    <Tooltip formatter={(value: number) => `€${value.toLocaleString("it-IT")}`} />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="toner" 
                      stackId="1"
                      name="Toner"
                      stroke="#3b82f6" 
                      fill="#3b82f6"
                      fillOpacity={0.6}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="manutenzione" 
                      stackId="1"
                      name="Manutenzione"
                      stroke="#10b981" 
                      fill="#10b981"
                      fillOpacity={0.6}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Costo per Pagina - Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[
                    { month: "Gen", cpp: 0.0152 },
                    { month: "Feb", cpp: 0.0148 },
                    { month: "Mar", cpp: 0.0155 },
                    { month: "Apr", cpp: 0.0145 },
                    { month: "Mag", cpp: 0.0149 },
                    { month: "Giu", cpp: 0.0143 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis 
                      domain={[0.013, 0.017]}
                      tickFormatter={(v) => `€${v.toFixed(4)}`}
                    />
                    <Tooltip formatter={(value: number) => `€${value.toFixed(4)}`} />
                    <Line 
                      type="monotone" 
                      dataKey="cpp" 
                      name="Costo/Pagina"
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

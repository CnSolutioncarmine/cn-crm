import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend
} from "recharts";
import { Download, Fuel, Gauge, Clock, AlertTriangle, TrendingUp } from "lucide-react";
import { format, subDays, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { useVehicles, Vehicle } from "@/hooks/useVehicles";
import { useVehicleFuelCosts, VehicleFuelCostData } from "@/hooks/useVehicleFuelCosts";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useFleetAlerts, FleetAlert } from "@/hooks/useFleetAlerts";
import { useVerizonMappings, useVerizonEnrichedData } from "@/hooks/useVerizonConnect";
import { exportToExcel } from "@/utils/exportUtils";
import { FleetAlertsList } from "./FleetAlertsList";

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export function FleetCostDashboard() {
  const [period, setPeriod] = useState("30");

  const { data: vehicles } = useVehicles();
  const { data: mappings } = useVerizonMappings();
  const { data: enrichedLocations } = useVerizonEnrichedData();
  const fuelCosts = useVehicleFuelCosts(vehicles, enrichedLocations, mappings);

  const fromDate = format(subDays(new Date(), parseInt(period)), "yyyy-MM-dd");
  const toDate = format(new Date(), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate, toDate);
  const { data: alerts } = useFleetAlerts();

  // KPI calculations
  const totalDailyKm = useMemo(() =>
    fuelCosts.reduce((sum, v) => sum + (v.dailyDistanceKm || 0), 0),
    [fuelCosts]
  );
  const totalEstFuelCost = useMemo(() =>
    fuelCosts.reduce((sum, v) => sum + (v.estimatedFuelCost || 0), 0),
    [fuelCosts]
  );
  const totalEngineHours = useMemo(() =>
    fuelCosts.reduce((sum, v) => sum + ((v.engineMinutes || 0) / 60), 0),
    [fuelCosts]
  );
  const totalIdleHours = useMemo(() =>
    fuelCosts.reduce((sum, v) => sum + ((v.idleMinutes || 0) / 60), 0),
    [fuelCosts]
  );
  const unreadAlerts = alerts?.filter(a => !a.is_read).length || 0;

  // Chart data: cost per vehicle
  const costPerVehicle = useMemo(() =>
    fuelCosts
      .filter(v => v.estimatedFuelCost && v.estimatedFuelCost > 0)
      .sort((a, b) => (b.estimatedFuelCost || 0) - (a.estimatedFuelCost || 0))
      .slice(0, 10)
      .map(v => ({
        name: v.licensePlate,
        costo: Number((v.estimatedFuelCost || 0).toFixed(2)),
        km: Number((v.deltaKm || 0).toFixed(1)),
      })),
    [fuelCosts]
  );

  // Chart data: km per vehicle (pie)
  const kmPerVehicle = useMemo(() =>
    fuelCosts
      .filter(v => v.dailyDistanceKm && v.dailyDistanceKm > 0)
      .sort((a, b) => (b.dailyDistanceKm || 0) - (a.dailyDistanceKm || 0))
      .slice(0, 8)
      .map(v => ({
        name: v.licensePlate,
        value: Number((v.dailyDistanceKm || 0).toFixed(1)),
      })),
    [fuelCosts]
  );

  // Historical trend from daily stats
  const dailyTrend = useMemo(() => {
    if (!dailyStats?.length) return [];
    const byDate = new Map<string, { km: number; cost: number }>();
    for (const s of dailyStats) {
      const existing = byDate.get(s.stat_date) || { km: 0, cost: 0 };
      existing.km += Number(s.daily_distance_km || 0);
      existing.cost += Number(s.estimated_fuel_cost || 0);
      byDate.set(s.stat_date, existing);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        data: format(new Date(date), "dd/MM", { locale: it }),
        km: Number(vals.km.toFixed(1)),
        costo: Number(vals.cost.toFixed(2)),
      }));
  }, [dailyStats]);

  // Export handler
  const handleExport = () => {
    const exportData = fuelCosts.map(v => ({
      Targa: v.licensePlate,
      "Km Giornalieri": v.dailyDistanceKm ?? "",
      "Odometro Verizon (km)": v.verizonOdometerKm ?? "",
      "Km CRM": v.crmKm ?? "",
      "Delta Km": v.deltaKm ?? "",
      "Ore Motore": v.engineMinutes ? (v.engineMinutes / 60).toFixed(1) : "",
      "Ore Sosta": v.idleMinutes ? (v.idleMinutes / 60).toFixed(1) : "",
      "Costo Stimato €": v.estimatedFuelCost?.toFixed(2) ?? "",
      "Costo/km €": v.costPerKm?.toFixed(3) ?? "",
      "Consumo km/L": v.avgConsumption ?? "",
      "Costo/L €": v.fuelCostPerLiter ?? "",
    }));
    exportToExcel(exportData, `flotta-costi-${format(new Date(), "yyyy-MM-dd")}`, "Costi Flotta");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard Costi Flotta</h1>
          <p className="text-muted-foreground text-sm">
            Monitoraggio costi, km e telemetria in tempo reale
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Ultimi 7 giorni</SelectItem>
              <SelectItem value="30">Ultimi 30 giorni</SelectItem>
              <SelectItem value="90">Ultimi 3 mesi</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={handleExport} className="gap-2">
            <Download className="h-4 w-4" />
            Esporta XLSX
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Km Oggi</CardTitle>
            <Gauge className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalDailyKm.toFixed(0)}</div>
            <p className="text-xs text-muted-foreground">km totali flotta</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Costo Carburante</CardTitle>
            <Fuel className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">€{totalEstFuelCost.toFixed(0)}</div>
            <p className="text-xs text-muted-foreground">stima basata su delta km</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ore Motore</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEngineHours.toFixed(0)}h</div>
            <p className="text-xs text-muted-foreground">totale flotta</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ore Sosta</CardTitle>
            <Clock className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-500">{totalIdleHours.toFixed(0)}h</div>
            <p className="text-xs text-muted-foreground">motore acceso fermo</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Alert</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{unreadAlerts}</div>
            <p className="text-xs text-muted-foreground">non letti</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cost per vehicle bar chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Costo Carburante per Veicolo</CardTitle>
          </CardHeader>
          <CardContent>
            {costPerVehicle.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={costPerVehicle} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" tickFormatter={v => `€${v}`} />
                  <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: number) => [`€${v.toFixed(2)}`, "Costo"]} />
                  <Bar dataKey="costo" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nessun dato disponibile. Configura i costi km o consumo nei veicoli.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Km distribution pie chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribuzione Km Giornalieri</CardTitle>
          </CardHeader>
          <CardContent>
            {kmPerVehicle.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={kmPerVehicle}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}km`}
                  >
                    {kmPerVehicle.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v} km`, "Distanza"]} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                Dati GPS non disponibili
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Historical trend */}
      {dailyTrend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Trend Giornaliero
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={dailyTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="data" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="km" orientation="left" tickFormatter={v => `${v}km`} />
                <YAxis yAxisId="cost" orientation="right" tickFormatter={v => `€${v}`} />
                <Tooltip />
                <Legend />
                <Line yAxisId="km" type="monotone" dataKey="km" stroke="hsl(var(--primary))" name="Km" />
                <Line yAxisId="cost" type="monotone" dataKey="costo" stroke="hsl(var(--chart-2))" name="Costo €" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Alerts section */}
      <FleetAlertsList alerts={alerts || []} />
    </div>
  );
}

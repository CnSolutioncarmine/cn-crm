import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Car, Fuel, Clock, Route, TrendingUp } from "lucide-react";
import { format, subDays } from "date-fns";
import { it } from "date-fns/locale";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useVehicles } from "@/hooks/useVehicles";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";

export function TecnicoFleetStats() {
  const [period, setPeriod] = useState("7");
  const { data: employee } = useCurrentEmployee();
  const { data: vehicles } = useVehicles();

  // Find technician's assigned vehicle
  const myVehicle = useMemo(() => {
    if (!employee || !vehicles) return null;
    return vehicles.find(v => v.assigned_employee_id === employee.id) || null;
  }, [employee, vehicles]);

  const fromDate = format(subDays(new Date(), parseInt(period)), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate);

  // Filter stats for my vehicle
  const myStats = useMemo(() => {
    if (!myVehicle || !dailyStats) return [];
    return dailyStats
      .filter(s => s.vehicle_id === myVehicle.id)
      .sort((a, b) => a.stat_date.localeCompare(b.stat_date));
  }, [myVehicle, dailyStats]);

  // Totals
  const totalKm = myStats.reduce((sum, s) => sum + Number(s.daily_distance_km || 0), 0);
  const totalFuelCost = myStats.reduce((sum, s) => sum + Number(s.estimated_fuel_cost || 0), 0);
  const totalEngineH = myStats.reduce((sum, s) => sum + (s.engine_minutes || 0) / 60, 0);
  const totalIdleH = myStats.reduce((sum, s) => sum + (s.idle_minutes || 0) / 60, 0);

  // Chart data
  const chartData = myStats.map(s => ({
    data: format(new Date(s.stat_date), "dd/MM", { locale: it }),
    km: Number(s.daily_distance_km || 0).toFixed(1),
    costo: Number(s.estimated_fuel_cost || 0).toFixed(2),
  }));

  if (!myVehicle) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Car className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">Nessun veicolo assegnato</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Vehicle info */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Car className="h-4 w-4" />
              {myVehicle.brand} {myVehicle.model}
            </span>
            <Badge variant="outline" className="font-mono">{myVehicle.license_plate}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 giorni</SelectItem>
                <SelectItem value="30">30 giorni</SelectItem>
                <SelectItem value="90">3 mesi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Route className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Km Totali</p>
            <p className="text-xl font-bold">{totalKm.toFixed(0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Fuel className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Costo Carburante</p>
            <p className="text-xl font-bold">€{totalFuelCost.toFixed(0)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Clock className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Ore Motore</p>
            <p className="text-xl font-bold">{totalEngineH.toFixed(0)}h</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Clock className="h-4 w-4 mx-auto text-orange-500 mb-1" />
            <p className="text-xs text-muted-foreground">Ore Sosta</p>
            <p className="text-xl font-bold text-orange-500">{totalIdleH.toFixed(0)}h</p>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Km Giornalieri
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="data" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="km" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Km" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {myStats.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          Nessun dato storico disponibile per questo periodo.
        </p>
      )}
    </div>
  );
}

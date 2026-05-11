import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { Calculator, Fuel, Shield, FileText, Wrench } from "lucide-react";
import { useVehicles } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format, subMonths } from "date-fns";

interface VehicleTCO {
  licensePlate: string;
  vehicle: string;
  fuelCost: number;
  maintenanceCost: number;
  insuranceCost: number;
  total: number;
}

export function FleetTCODashboard() {
  const { data: vehicles } = useVehicles();
  const fromDate = format(subMonths(new Date(), 12), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate);

  // Fetch maintenance costs
  const { data: maintenanceLogs } = useQuery({
    queryKey: ["fleet-maintenance-costs"],
    queryFn: async () => {
      if (!vehicles) return [];
      const ids = vehicles.map(v => v.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("vehicle_maintenance_log")
        .select("vehicle_id, cost")
        .in("vehicle_id", ids)
        .gte("maintenance_date", fromDate);
      if (error) throw error;
      return data || [];
    },
    enabled: !!vehicles && vehicles.length > 0,
  });

  // Fetch fuel log costs
  const { data: fuelLogs } = useQuery({
    queryKey: ["fleet-fuel-costs"],
    queryFn: async () => {
      if (!vehicles) return [];
      const ids = vehicles.map(v => v.id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("vehicle_fuel_log")
        .select("vehicle_id, total_cost")
        .in("vehicle_id", ids)
        .gte("refuel_date", fromDate);
      if (error) throw error;
      return data || [];
    },
    enabled: !!vehicles && vehicles.length > 0,
  });

  const tcoData = useMemo(() => {
    if (!vehicles) return [];

    return vehicles
      .filter(v => v.status !== "dismesso")
      .map(v => {
        // Fuel: real fuel logs or estimated from daily stats
        const realFuel = fuelLogs?.filter(f => f.vehicle_id === v.id).reduce((s, f) => s + (f.total_cost || 0), 0) || 0;
        const estimatedFuel = dailyStats?.filter(s => s.vehicle_id === v.id).reduce((s, d) => s + Number(d.estimated_fuel_cost || 0), 0) || 0;
        const fuelCost = realFuel > 0 ? realFuel : estimatedFuel;

        // Maintenance
        const maintenanceCost = maintenanceLogs?.filter(m => m.vehicle_id === v.id).reduce((s, m) => s + (m.cost || 0), 0) || 0;

        // Insurance (estimated annual, placeholder)
        const insuranceCost = 0; // No insurance cost table yet

        return {
          licensePlate: v.license_plate,
          vehicle: `${v.brand} ${v.model}`,
          fuelCost: Number(fuelCost.toFixed(2)),
          maintenanceCost: Number(maintenanceCost.toFixed(2)),
          insuranceCost,
          total: Number((fuelCost + maintenanceCost + insuranceCost).toFixed(2)),
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [vehicles, dailyStats, maintenanceLogs, fuelLogs]);

  const grandTotal = tcoData.reduce((s, v) => s + v.total, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="h-4 w-4" />
            Costo Totale di Possesso (TCO) — Ultimi 12 mesi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="text-center">
              <Fuel className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">Carburante</p>
              <p className="text-lg font-bold">€{tcoData.reduce((s, v) => s + v.fuelCost, 0).toFixed(0)}</p>
            </div>
            <div className="text-center">
              <Wrench className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">Manutenzione</p>
              <p className="text-lg font-bold">€{tcoData.reduce((s, v) => s + v.maintenanceCost, 0).toFixed(0)}</p>
            </div>
            <div className="text-center">
              <FileText className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">TCO Totale</p>
              <p className="text-lg font-bold text-primary">€{grandTotal.toFixed(0)}</p>
            </div>
          </div>

          {tcoData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={tcoData.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={v => `€${v}`} />
                <YAxis dataKey="licensePlate" type="category" width={80} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => `€${v.toFixed(2)}`} />
                <Legend />
                <Bar dataKey="fuelCost" stackId="a" fill="hsl(var(--primary))" name="Carburante" />
                <Bar dataKey="maintenanceCost" stackId="a" fill="hsl(var(--chart-2))" name="Manutenzione" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">Nessun dato disponibile</p>
          )}
        </CardContent>
      </Card>

      {/* Per-vehicle detail */}
      <div className="space-y-2">
        {tcoData.map(v => (
          <div key={v.licensePlate} className="flex items-center justify-between p-3 rounded-lg border">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs">{v.licensePlate}</Badge>
                <span className="text-sm">{v.vehicle}</span>
              </div>
            </div>
            <span className="font-bold text-sm">€{v.total.toFixed(0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

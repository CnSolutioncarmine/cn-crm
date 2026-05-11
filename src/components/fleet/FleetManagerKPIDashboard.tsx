import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";
import { LayoutDashboard, Users, Car, Fuel, Route, Clock } from "lucide-react";
import { useVehicles } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { format, subDays } from "date-fns";

export function FleetManagerKPIDashboard() {
  const { currentCompany } = useCompanyContext();
  const { data: vehicles } = useVehicles();
  const fromDate = format(subDays(new Date(), 30), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate);

  // Ticket stats per tech
  const { data: ticketStats } = useQuery({
    queryKey: ["manager-kpi-tickets", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from("tickets")
        .select("assigned_to, status, closed_at")
        .eq("company_id", currentCompany.id)
        .gte("created_at", fromDate);
      if (error) throw error;
      return (data || []) as { assigned_to: string | null; status: string | null; closed_at: string | null }[];
    },
    enabled: !!currentCompany?.id,
  });

  const techComparison = useMemo(() => {
    if (!vehicles) return [];

    const techs = vehicles
      .filter(v => v.assigned_employee_id && v.assigned_employee)
      .map(v => {
        const empId = v.assigned_employee_id!;
        const name = `${v.assigned_employee!.first_name} ${v.assigned_employee!.last_name}`;

        const vStats = dailyStats?.filter(s => s.vehicle_id === v.id) || [];
        const totalKm = vStats.reduce((s, d) => s + Number(d.daily_distance_km || 0), 0);
        const totalFuel = vStats.reduce((s, d) => s + Number(d.estimated_fuel_cost || 0), 0);
        const totalIdle = vStats.reduce((s, d) => s + (d.idle_minutes || 0), 0) / 60;

        const empTickets = ticketStats?.filter(t => t.assigned_to === empId) || [];
        const closedTickets = empTickets.filter(t => ["chiuso", "risolto"].includes(t.status || "")).length;
        const avgDuration = 0;

        return {
          name,
          licensePlate: v.license_plate,
          totalKm: Math.round(totalKm),
          totalFuel: Math.round(totalFuel),
          closedTickets,
          avgDuration,
          idleHours: Math.round(totalIdle * 10) / 10,
        };
      });

    return techs.sort((a, b) => b.closedTickets - a.closedTickets);
  }, [vehicles, dailyStats, ticketStats]);

  // Radar chart data (normalized)
  const radarData = useMemo(() => {
    if (techComparison.length === 0) return [];
    const maxKm = Math.max(...techComparison.map(t => t.totalKm), 1);
    const maxTickets = Math.max(...techComparison.map(t => t.closedTickets), 1);
    const maxDuration = Math.max(...techComparison.map(t => t.avgDuration), 1);

    const metrics = ["Km", "Ticket Chiusi", "Tempo Medio"];
    return metrics.map((metric, i) => {
      const entry: Record<string, any> = { metric };
      techComparison.slice(0, 5).forEach(tech => {
        let val = 0;
        if (i === 0) val = (tech.totalKm / maxKm) * 100;
        if (i === 1) val = (tech.closedTickets / maxTickets) * 100;
        if (i === 2) val = maxDuration > 0 ? ((maxDuration - tech.avgDuration) / maxDuration) * 100 : 50; // inverse: less is better
        entry[tech.name] = Math.round(val);
      });
      return entry;
    });
  }, [techComparison]);

  const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Users className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Tecnici Attivi</p>
            <p className="text-xl font-bold">{techComparison.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Route className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Km Totali (30g)</p>
            <p className="text-xl font-bold">{techComparison.reduce((s, t) => s + t.totalKm, 0).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Fuel className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-xs text-muted-foreground">Costo Flotta (30g)</p>
            <p className="text-xl font-bold">€{techComparison.reduce((s, t) => s + t.totalFuel, 0).toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 text-center">
            <Clock className="h-4 w-4 mx-auto text-orange-500 mb-1" />
            <p className="text-xs text-muted-foreground">Ore Sosta Totali</p>
            <p className="text-xl font-bold text-orange-500">{techComparison.reduce((s, t) => s + t.idleHours, 0).toFixed(0)}h</p>
          </CardContent>
        </Card>
      </div>

      {/* Bar comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" />
            Confronto Tecnici (30 giorni)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {techComparison.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={techComparison}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="closedTickets" fill="hsl(var(--primary))" name="Ticket Chiusi" />
                <Bar dataKey="totalKm" fill="hsl(var(--chart-2))" name="Km" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">Nessun dato</p>
          )}
        </CardContent>
      </Card>

      {/* Radar */}
      {radarData.length > 0 && techComparison.length >= 2 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Performance Radar</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                {techComparison.slice(0, 5).map((tech, i) => (
                  <Radar
                    key={tech.name}
                    name={tech.name}
                    dataKey={tech.name}
                    stroke={COLORS[i]}
                    fill={COLORS[i]}
                    fillOpacity={0.1}
                  />
                ))}
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

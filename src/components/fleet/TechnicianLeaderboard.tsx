import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Route, CheckCircle, Clock, Medal } from "lucide-react";
import { useVehicles } from "@/hooks/useVehicles";
import { useFleetDailyStats } from "@/hooks/useFleetDailyStats";
import { format, subDays } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface TechRanking {
  employeeId: string;
  name: string;
  totalKm: number;
  closedTickets: number;
  avgInterventionMin: number;
  licensePlate: string;
}

export function TechnicianLeaderboard() {
  const { currentCompany } = useCompanyContext();
  const { data: vehicles } = useVehicles();
  const fromDate = format(subDays(new Date(), 30), "yyyy-MM-dd");
  const { data: dailyStats } = useFleetDailyStats(fromDate);

  // Fetch closed tickets per technician in last 30 days
  const { data: ticketStats } = useQuery({
    queryKey: ["tech-ticket-stats", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const thirtyDaysAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("tickets")
        .select("assigned_to, status, closed_at")
        .eq("company_id", currentCompany.id)
        .in("status", ["chiuso", "risolto"])
        .gte("closed_at", thirtyDaysAgo);
      if (error) throw error;
      return (data || []) as { assigned_to: string | null; status: string | null; closed_at: string | null }[];
    },
    enabled: !!currentCompany?.id,
  });

  const rankings = useMemo(() => {
    if (!vehicles) return [];

    const techMap = new Map<string, TechRanking>();

    // Initialize from vehicles with assigned employees
    for (const v of vehicles) {
      if (!v.assigned_employee_id || !v.assigned_employee) continue;
      const name = `${v.assigned_employee.first_name} ${v.assigned_employee.last_name}`;
      if (!techMap.has(v.assigned_employee_id)) {
        techMap.set(v.assigned_employee_id, {
          employeeId: v.assigned_employee_id,
          name,
          totalKm: 0,
          closedTickets: 0,
          avgInterventionMin: 0,
          licensePlate: v.license_plate,
        });
      }

      // Add km from daily stats
      if (dailyStats) {
        const vStats = dailyStats.filter(s => s.vehicle_id === v.id);
        const km = vStats.reduce((sum, s) => sum + Number(s.daily_distance_km || 0), 0);
        techMap.get(v.assigned_employee_id)!.totalKm += km;
      }
    }

    // Add ticket stats
    if (ticketStats) {
      for (const t of ticketStats) {
        if (!t.assigned_to) continue;
        const tech = techMap.get(t.assigned_to);
        if (tech) {
          tech.closedTickets += 1;
        }
      }
    }

    return Array.from(techMap.values()).sort((a, b) => b.closedTickets - a.closedTickets);
  }, [vehicles, dailyStats, ticketStats]);

  const getMedalColor = (index: number) => {
    if (index === 0) return "text-yellow-500";
    if (index === 1) return "text-gray-400";
    if (index === 2) return "text-amber-700";
    return "text-muted-foreground";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Trophy className="h-4 w-4 text-yellow-500" />
          Classifica Tecnici (30 giorni)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rankings.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun dato disponibile
          </p>
        ) : (
          <div className="space-y-3">
            {rankings.map((tech, i) => (
              <div key={tech.employeeId} className="flex items-center gap-3 p-3 rounded-lg border">
                <Medal className={`h-5 w-5 shrink-0 ${getMedalColor(i)}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{tech.name}</span>
                    <Badge variant="outline" className="text-xs font-mono">{tech.licensePlate}</Badge>
                  </div>
                  <div className="flex items-center gap-4 mt-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      {tech.closedTickets} ticket
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Route className="h-3 w-3" />
                      {tech.totalKm.toFixed(0)} km
                    </span>
                    {tech.avgInterventionMin > 0 && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {tech.avgInterventionMin} min/int
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-lg font-bold text-muted-foreground">#{i + 1}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowLeft, Users, TrendingUp, TrendingDown, Minus, Star, Clock, Navigation, Target } from "lucide-react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, subMonths, endOfMonth, isAfter, isBefore, parseISO } from "date-fns";

interface TecnicoTeamBenchmarkProps {
  onBack: () => void;
}

export function TecnicoTeamBenchmark({ onBack }: TecnicoTeamBenchmarkProps) {
  const { data: employee } = useCurrentEmployee();
  const { data: mySessions = [], isLoading: myLoading } = useInterventionSessions(employee?.id);

  // All team sessions (no employee filter)
  const { data: teamSessions = [], isLoading: teamLoading } = useQuery({
    queryKey: ["team_sessions_benchmark"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .select("employee_id, started_at, ended_at, status, actual_distance_km, estimated_distance_km")
        .eq("status", "completed")
        .gte("started_at", subMonths(new Date(), 2).toISOString());
      if (error) throw error;
      return data || [];
    },
  });

  // Team feedback
  const { data: teamFeedback } = useQuery({
    queryKey: ["team_feedback_benchmark"],
    queryFn: async () => {
      const { data } = await supabase.from("ticket_feedback").select("overall_rating, ticket_id").not("overall_rating", "is", null);
      return data || [];
    },
  });

  // My feedback
  const { data: myFeedback } = useQuery({
    queryKey: ["my_feedback_benchmark", employee?.id],
    queryFn: async () => {
      const { data: tickets } = await supabase.from("tickets").select("id").eq("assigned_to", employee!.id);
      if (!tickets?.length) return [];
      const ids = tickets.map(t => t.id);
      const { data } = await supabase.from("ticket_feedback").select("overall_rating").in("ticket_id", ids).not("overall_rating", "is", null);
      return data || [];
    },
    enabled: !!employee?.id,
  });

  const isLoading = myLoading || teamLoading;

  const monthStart = startOfMonth(new Date());
  const prevMonthStart = startOfMonth(subMonths(new Date(), 1));
  const prevMonthEnd = endOfMonth(subMonths(new Date(), 1));

  const kpis = useMemo(() => {
    const myCompleted = mySessions.filter(s => s.status === "completed");
    const myThisMonth = myCompleted.filter(s => isAfter(parseISO(s.started_at), monthStart));
    const myLastMonth = myCompleted.filter(s => {
      const d = parseISO(s.started_at);
      return isAfter(d, prevMonthStart) && isBefore(d, prevMonthEnd);
    });

    const teamThisMonth = teamSessions.filter((s: any) => isAfter(parseISO(s.started_at), monthStart));
    const uniqueEmployees = new Set(teamThisMonth.map((s: any) => s.employee_id));
    const teamSize = Math.max(uniqueEmployees.size, 1);

    const avgDuration = (sessions: any[]) => {
      const valid = sessions.filter(s => s.ended_at);
      if (valid.length === 0) return 0;
      return valid.reduce((sum, s) => sum + (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000, 0) / valid.length;
    };

    const avgKm = (sessions: any[]) => {
      if (sessions.length === 0) return 0;
      return sessions.reduce((sum, s) => sum + (s.actual_distance_km || s.estimated_distance_km || 0), 0) / sessions.length;
    };

    const myAvgRating = myFeedback?.length ? myFeedback.reduce((s, f) => s + (f.overall_rating || 0), 0) / myFeedback.length : 0;
    const teamAvgRating = teamFeedback?.length ? teamFeedback.reduce((s: number, f: any) => s + (f.overall_rating || 0), 0) / teamFeedback.length : 0;

    const myCount = myThisMonth.length;
    const teamAvgCount = teamThisMonth.length / teamSize;

    const myDur = avgDuration(myThisMonth);
    const teamDur = avgDuration(teamThisMonth);

    const myKmAvg = avgKm(myThisMonth);
    const teamKmAvg = avgKm(teamThisMonth);

    // Rank
    const employeeCounts: Record<string, number> = {};
    teamThisMonth.forEach((s: any) => { employeeCounts[s.employee_id] = (employeeCounts[s.employee_id] || 0) + 1; });
    const allCounts = Object.values(employeeCounts).sort((a, b) => b - a);
    const myRank = allCounts.indexOf(myCount) + 1;
    const percentile = teamSize > 0 ? Math.round((1 - (myRank - 1) / teamSize) * 100) : 0;

    // vs last month
    const lastMonthCount = myLastMonth.length;
    const trend = myCount > lastMonthCount ? "up" : myCount < lastMonthCount ? "down" : "same";

    return {
      myCount, teamAvgCount: Math.round(teamAvgCount),
      myDur: Math.round(myDur), teamDur: Math.round(teamDur),
      myRating: myAvgRating, teamRating: teamAvgRating,
      myKm: Math.round(myKmAvg), teamKm: Math.round(teamKmAvg),
      percentile, trend, lastMonthCount, teamSize,
    };
  }, [mySessions, teamSessions, myFeedback, teamFeedback, monthStart, prevMonthStart, prevMonthEnd]);

  const TrendIcon = kpis.trend === "up" ? TrendingUp : kpis.trend === "down" ? TrendingDown : Minus;
  const trendColor = kpis.trend === "up" ? "text-green-500" : kpis.trend === "down" ? "text-destructive" : "text-muted-foreground";

  const CompareBar = ({ label, myVal, teamVal, unit, icon: Icon, lowerIsBetter = false }: any) => {
    const max = Math.max(myVal, teamVal, 1);
    const myPct = (myVal / max) * 100;
    const teamPct = (teamVal / max) * 100;
    const isBetter = lowerIsBetter ? myVal <= teamVal : myVal >= teamVal;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5"><Icon className="h-4 w-4 text-muted-foreground" />{label}</span>
          <span className={`font-medium ${isBetter ? "text-green-600" : "text-muted-foreground"}`}>{myVal}{unit} vs {teamVal}{unit}</span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] w-6">Tu</span>
            <div className="flex-1 bg-muted rounded-full h-2"><div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${myPct}%` }} /></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] w-6">Team</span>
            <div className="flex-1 bg-muted rounded-full h-2"><div className="bg-muted-foreground/40 h-2 rounded-full transition-all" style={{ width: `${teamPct}%` }} /></div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
          <Users className="h-5 w-5 text-primary" />
          <h1 className="font-semibold">Confronto Team</h1>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {isLoading ? (
            [1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)
          ) : (
            <>
              {/* Rank card */}
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
                <CardContent className="pt-4 text-center">
                  <p className="text-sm text-muted-foreground mb-1">La tua posizione</p>
                  <p className="text-3xl font-bold">Top {Math.max(100 - kpis.percentile, 1)}%</p>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <TrendIcon className={`h-4 w-4 ${trendColor}`} />
                    <span className={`text-sm ${trendColor}`}>
                      {kpis.trend === "up" ? "In crescita" : kpis.trend === "down" ? "In calo" : "Stabile"} vs mese scorso
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {kpis.myCount} interventi questo mese (vs {kpis.lastMonthCount} mese scorso)
                  </p>
                </CardContent>
              </Card>

              {/* Comparisons */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">KPI vs Media Team ({kpis.teamSize} tecnici)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <CompareBar label="Interventi/mese" myVal={kpis.myCount} teamVal={kpis.teamAvgCount} unit="" icon={Target} />
                  <CompareBar label="Durata media" myVal={kpis.myDur} teamVal={kpis.teamDur} unit="'" icon={Clock} lowerIsBetter />
                  <CompareBar label="Rating clienti" myVal={kpis.myRating.toFixed(1)} teamVal={kpis.teamRating.toFixed(1)} unit="" icon={Star} />
                  <CompareBar label="Km medi" myVal={kpis.myKm} teamVal={kpis.teamKm} unit="km" icon={Navigation} lowerIsBetter />
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

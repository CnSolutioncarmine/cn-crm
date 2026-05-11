import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Clock, MapPin, Star, Target, TrendingUp, TrendingDown, Minus, Award } from "lucide-react";
import { startOfWeek, startOfMonth, endOfMonth, isToday, subMonths, subWeeks, isAfter, isBefore, parseISO, format } from "date-fns";
import { BarChart, Bar, ResponsiveContainer, XAxis, Tooltip } from "recharts";

function useTechnicianFeedbackRating(employeeId?: string) {
  return useQuery({
    queryKey: ["tech_feedback_rating", employeeId],
    queryFn: async () => {
      const { data: tickets } = await supabase.from("tickets").select("id").eq("assigned_to", employeeId!);
      if (!tickets || tickets.length === 0) return { avg: 0, count: 0 };
      const ids = tickets.map(t => t.id);
      const { data: feedbacks } = await supabase.from("ticket_feedback").select("overall_rating").in("ticket_id", ids).not("overall_rating", "is", null);
      if (!feedbacks || feedbacks.length === 0) return { avg: 0, count: 0 };
      const sum = feedbacks.reduce((s, f) => s + (f.overall_rating || 0), 0);
      return { avg: sum / feedbacks.length, count: feedbacks.length };
    },
    enabled: !!employeeId,
  });
}

export function TecnicoStats() {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions, isLoading } = useInterventionSessions(employee?.id);
  const { data: rating } = useTechnicianFeedbackRating(employee?.id);

  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const prevMonthStart = startOfMonth(subMonths(now, 1));
  const prevMonthEnd = endOfMonth(subMonths(now, 1));

  const completedSessions = useMemo(() => sessions?.filter(s => s.status === "completed") ?? [], [sessions]);

  const todayCount = completedSessions.filter(s => isToday(new Date(s.started_at))).length;
  const weekCount = completedSessions.filter(s => new Date(s.started_at) >= weekStart).length;
  const monthCount = completedSessions.filter(s => {
    const d = new Date(s.started_at);
    return d >= monthStart && d <= monthEnd;
  }).length;
  const prevMonthCount = completedSessions.filter(s => {
    const d = new Date(s.started_at);
    return isAfter(d, prevMonthStart) && isBefore(d, prevMonthEnd);
  }).length;

  const totalKmMonth = completedSessions
    .filter(s => { const d = new Date(s.started_at); return d >= monthStart && d <= monthEnd; })
    .reduce((sum, s) => sum + ((s as any).travel_distance_km || s.actual_distance_km || s.estimated_distance_km || 0), 0);

  const avgResolutionMin = completedSessions.length > 0
    ? completedSessions.reduce((sum, s) => {
        if (!s.started_at || !s.ended_at) return sum;
        return sum + (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000;
      }, 0) / completedSessions.length
    : 0;

  // Weekly trend (last 4 weeks)
  const weeklyTrend = useMemo(() => {
    return Array.from({ length: 4 }, (_, i) => {
      const wStart = subWeeks(weekStart, 3 - i);
      const wEnd = subWeeks(weekStart, 2 - i);
      const count = completedSessions.filter(s => {
        const d = parseISO(s.started_at);
        return isAfter(d, wStart) && isBefore(d, wEnd);
      }).length;
      return { week: `S${4 - 3 + i}`, count };
    });
  }, [completedSessions, weekStart]);

  // Best day
  const bestDay = useMemo(() => {
    const dayCounts: Record<string, number> = {};
    completedSessions.forEach(s => {
      const day = s.started_at.split("T")[0];
      dayCounts[day] = (dayCounts[day] || 0) + 1;
    });
    const best = Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0];
    return best ? { date: best[0], count: best[1] } : null;
  }, [completedSessions]);

  const monthTrend = monthCount > prevMonthCount ? "up" : monthCount < prevMonthCount ? "down" : "same";
  const TrendIcon = monthTrend === "up" ? TrendingUp : monthTrend === "down" ? TrendingDown : Minus;
  const trendColor = monthTrend === "up" ? "text-green-500" : monthTrend === "down" ? "text-destructive" : "text-muted-foreground";

  const dailyGoal = 6;
  const dailyProgress = Math.min((todayCount / dailyGoal) * 100, 100);

  if (isLoading) return <div className="p-4 space-y-4"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;

  return (
    <div className="p-4 space-y-4">
      {/* Daily Goal */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="h-5 w-5" /> Obiettivo Giornaliero
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl font-bold">{todayCount}/{dailyGoal}</span>
            <span className="text-sm text-muted-foreground">{Math.round(dailyProgress)}%</span>
          </div>
          <Progress value={dailyProgress} className="h-3" />
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="pt-4 text-center">
            <BarChart3 className="h-6 w-6 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{weekCount}</p>
            <p className="text-xs text-muted-foreground">Settimana</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="flex items-center justify-center gap-1 mb-1">
              <TrendIcon className={`h-5 w-5 ${trendColor}`} />
            </div>
            <p className="text-2xl font-bold">{monthCount}</p>
            <p className="text-xs text-muted-foreground">Mese ({prevMonthCount} prec.)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <Clock className="h-6 w-6 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{Math.round(avgResolutionMin)}'</p>
            <p className="text-xs text-muted-foreground">Media risoluz.</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <MapPin className="h-6 w-6 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{Math.round(totalKmMonth)}</p>
            <p className="text-xs text-muted-foreground">Km mese</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly trend chart */}
      {weeklyTrend.some(w => w.count > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Trend Settimanale</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={100}>
              <BarChart data={weeklyTrend}>
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => [v, "Interventi"]} />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Extra Stats */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Rating clienti</span>
            <span className="font-medium flex items-center gap-1">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              {rating?.avg ? rating.avg.toFixed(1) : "N/D"} ({rating?.count ?? 0})
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Interventi totali</span>
            <span className="font-medium">{completedSessions.length}</span>
          </div>
          {bestDay && (
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground flex items-center gap-1"><Award className="h-4 w-4" /> Miglior giorno</span>
              <span className="font-medium">{format(parseISO(bestDay.date), "dd/MM")} ({bestDay.count})</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { CalendarDays, CheckCircle, Clock, Target, Wrench } from "lucide-react";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { startOfWeek, endOfWeek, subWeeks, format, differenceInHours } from "date-fns";
import { it } from "date-fns/locale";

export function WeeklyKPIReport() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const now = new Date();
  const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 });
  const thisWeekEnd = endOfWeek(now, { weekStartsOn: 1 });
  const lastWeekStart = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
  const lastWeekEnd = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });

  const { data, isLoading } = useQuery({
    queryKey: ["weekly_kpi", companyId],
    queryFn: async () => {
      // This week closed tickets
      const { data: thisWeekTickets } = await supabase
        .from("tickets")
        .select("id, created_at, closed_at, sla_due_at")
        .eq("company_id", companyId!)
        .gte("closed_at", thisWeekStart.toISOString())
        .lte("closed_at", thisWeekEnd.toISOString());

      // Last week closed tickets
      const { data: lastWeekTickets } = await supabase
        .from("tickets")
        .select("id, created_at, closed_at, sla_due_at")
        .eq("company_id", companyId!)
        .gte("closed_at", lastWeekStart.toISOString())
        .lte("closed_at", lastWeekEnd.toISOString());

      // Reopened count this week
      const { count: reopenedCount } = await supabase
        .from("ticket_activity_log")
        .select("id", { count: "exact", head: true })
        .eq("action", "reopened")
        .gte("created_at", thisWeekStart.toISOString())
        .lte("created_at", thisWeekEnd.toISOString());

      const tw = thisWeekTickets || [];
      const lw = lastWeekTickets || [];

      // Avg resolution time (hours)
      const avgResolution = tw.length > 0
        ? tw.reduce((sum, t) => {
            if (t.closed_at && t.created_at) {
              return sum + differenceInHours(new Date(t.closed_at), new Date(t.created_at));
            }
            return sum;
          }, 0) / tw.length
        : 0;

      // SLA compliance
      const slaCompliant = tw.filter(t => t.sla_due_at && t.closed_at && new Date(t.closed_at) <= new Date(t.sla_due_at)).length;
      const slaTotal = tw.filter(t => t.sla_due_at).length;
      const slaRate = slaTotal > 0 ? Math.round((slaCompliant / slaTotal) * 100) : 100;

      // First-time fix rate
      const ftfr = tw.length > 0 ? Math.round(((tw.length - (reopenedCount || 0)) / tw.length) * 100) : 100;

      return {
        thisWeek: tw.length,
        lastWeek: lw.length,
        avgResolutionHours: Math.round(avgResolution),
        slaRate,
        firstTimeFixRate: ftfr,
        chartData: [
          { name: "Sett. prec.", value: lw.length, fill: "hsl(var(--muted-foreground))" },
          { name: "Questa sett.", value: tw.length, fill: "hsl(var(--primary))" },
        ],
      };
    },
    enabled: !!companyId,
  });

  if (isLoading || !data) return null;

  const kpis = [
    {
      icon: CheckCircle,
      label: "Ticket chiusi",
      value: data.thisWeek,
      comparison: data.lastWeek,
      unit: "",
    },
    {
      icon: Clock,
      label: "Tempo medio risol.",
      value: data.avgResolutionHours,
      unit: "h",
    },
    {
      icon: Target,
      label: "SLA rispettati",
      value: data.slaRate,
      unit: "%",
    },
    {
      icon: Wrench,
      label: "First-time fix",
      value: data.firstTimeFixRate,
      unit: "%",
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <CalendarDays className="h-4 w-4" />
          Report Settimanale
          <Badge variant="secondary" className="text-[10px] ml-auto">
            {format(thisWeekStart, "dd MMM", { locale: it })} - {format(thisWeekEnd, "dd MMM", { locale: it })}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((kpi) => {
            const diff = kpi.comparison !== undefined ? kpi.value - kpi.comparison : null;
            return (
              <div key={kpi.label} className="text-center p-3 rounded-lg bg-muted/30">
                <kpi.icon className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                <p className="text-lg font-bold">{kpi.value}{kpi.unit}</p>
                <p className="text-[10px] text-muted-foreground">{kpi.label}</p>
                {diff !== null && (
                  <p className={`text-[10px] mt-0.5 ${diff > 0 ? "text-green-600" : diff < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                    {diff > 0 ? "+" : ""}{diff} vs prec.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Mini chart */}
        <ResponsiveContainer width="100%" height={100}>
          <BarChart data={data.chartData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis hide />
            <Tooltip />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {data.chartData.map((entry, index) => (
                <Cell key={index} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

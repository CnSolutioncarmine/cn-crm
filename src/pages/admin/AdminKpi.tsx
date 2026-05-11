import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, BarChart, Bar, Legend } from "recharts";
import { TrendingUp, AlertTriangle, Clock, Wrench, Euro, Activity } from "lucide-react";

type Range = "7d" | "30d" | "90d";

function statCard(title: string, value: string, sub: string, Icon: any, accent = "text-primary") {
  return (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${accent}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground mt-1">{sub}</p>
      </CardContent>
    </Card>
  );
}

export default function AdminKpi() {
  const [range, setRange] = useState<Range>("30d");
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const since = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString().slice(0, 10);
  }, [days]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["kpi-daily", range],
    queryFn: async () => {
      const { data, error } = await supabase.from("mv_kpi_daily" as any)
        .select("*").gte("day", since).order("day");
      if (error) throw error;
      return data as any[];
    },
  });

  const totals = useMemo(() => {
    if (!data) return null;
    const opened = data.reduce((s, r) => s + (r.tickets_opened || 0), 0);
    const resolved = data.reduce((s, r) => s + (r.tickets_resolved || 0), 0);
    const breached = data.reduce((s, r) => s + (r.sla_breached || 0), 0);
    const cost = data.reduce((s, r) => s + Number(r.total_cost || 0), 0);
    const ftf = data.reduce((s, r) => s + (r.first_time_fix_count || 0), 0);
    const avgRes = data.filter(r => r.avg_resolution_hours).reduce((s, r, _, arr) =>
      s + Number(r.avg_resolution_hours) / arr.length, 0);
    return {
      opened, resolved, breached, cost, ftf, avgRes,
      slaPct: opened ? Math.round((1 - breached / opened) * 100) : 100,
      ftfPct: resolved ? Math.round((ftf / resolved) * 100) : 0,
      resolveRate: opened ? Math.round((resolved / opened) * 100) : 0,
    };
  }, [data]);

  const refresh = async () => {
    await supabase.rpc("refresh_mv_kpi_daily" as any);
    refetch();
  };

  return (
    <div className="container mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Dashboard KPI</h1>
          <p className="text-sm text-muted-foreground">Indicatori operativi su ticket, SLA, costi e produttività.</p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={range} onValueChange={v => setRange(v as Range)}>
            <TabsList>
              <TabsTrigger value="7d">7g</TabsTrigger>
              <TabsTrigger value="30d">30g</TabsTrigger>
              <TabsTrigger value="90d">90g</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button size="sm" variant="outline" onClick={refresh}>Aggiorna</Button>
        </div>
      </div>

      {isLoading && <p>Caricamento…</p>}

      {totals && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {statCard("Ticket aperti", String(totals.opened), `${totals.resolveRate}% risolti`, Activity)}
            {statCard("Ticket risolti", String(totals.resolved), `${days}g`, Wrench, "text-green-600")}
            {statCard("SLA rispettato", `${totals.slaPct}%`, `${totals.breached} breach`, AlertTriangle, totals.slaPct >= 90 ? "text-green-600" : "text-amber-600")}
            {statCard("First-Time-Fix", `${totals.ftfPct}%`, `${totals.ftf} interventi`, TrendingUp, "text-blue-600")}
            {statCard("T. medio risoluz.", `${totals.avgRes.toFixed(1)}h`, "media periodo", Clock)}
            {statCard("Costo totale", `€ ${totals.cost.toFixed(0)}`, "labor + parts", Euro, "text-amber-700")}
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Andamento ticket</CardTitle></CardHeader>
            <CardContent style={{ height: 280 }}>
              <ResponsiveContainer>
                <LineChart data={data}>
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="tickets_opened" name="Aperti" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="tickets_resolved" name="Risolti" stroke="hsl(142 71% 45%)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="sla_breached" name="SLA breach" stroke="hsl(0 84% 60%)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Costi giornalieri (€)</CardTitle></CardHeader>
            <CardContent style={{ height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={data}>
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="total_cost" name="Costo" fill="hsl(var(--primary))" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

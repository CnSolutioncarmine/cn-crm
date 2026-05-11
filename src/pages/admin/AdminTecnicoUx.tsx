import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw, Timer, Zap, AlertTriangle } from "lucide-react";

interface UxEvent {
  id: string;
  event_name: string;
  event_category: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  employee_id: string | null;
  ticket_id: string | null;
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

/**
 * Dashboard Telemetria UX App Tecnico.
 * Aggrega eventi `flow.step.duration` per identificare punti di frizione
 * nei wizard (chiusura, recupero cartaceo) e ticket aperti più a lungo.
 */
export default function AdminTecnicoUx() {
  const [events, setEvents] = useState<UxEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState("7");

  const load = async () => {
    setLoading(true);
    try {
      const since = new Date(Date.now() - Number(days) * 86_400_000).toISOString();
      const { data } = await supabase
        .from("tecnico_app_events")
        .select("id,event_name,event_category,metadata,created_at,employee_id,ticket_id")
        .gte("created_at", since)
        .in("event_category", ["navigation", "ticket", "session", "offline", "sync"])
        .order("created_at", { ascending: false })
        .limit(2000);
      setEvents((data ?? []) as UxEvent[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [days]);

  // Aggregazione: tempo medio per step di ogni flow
  const stepStats = useMemo(() => {
    const buckets: Record<string, { count: number; totalMs: number; maxMs: number }> = {};
    for (const e of events) {
      if (e.event_name !== "flow.step.duration") continue;
      const m = (e.metadata ?? {}) as { flow?: string; step?: string; elapsed_ms?: number };
      if (!m.flow || !m.step || typeof m.elapsed_ms !== "number") continue;
      const key = `${m.flow}::${m.step}`;
      const b = buckets[key] ?? { count: 0, totalMs: 0, maxMs: 0 };
      b.count++;
      b.totalMs += m.elapsed_ms;
      if (m.elapsed_ms > b.maxMs) b.maxMs = m.elapsed_ms;
      buckets[key] = b;
    }
    return Object.entries(buckets)
      .map(([key, v]) => {
        const [flow, step] = key.split("::");
        return { flow, step, count: v.count, avgMs: v.totalMs / v.count, maxMs: v.maxMs };
      })
      .sort((a, b) => b.avgMs - a.avgMs);
  }, [events]);

  // Aggregazione: top eventi per nome
  const topEvents = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of events) {
      counts[e.event_name] = (counts[e.event_name] ?? 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
  }, [events]);

  // KPI: friction score = step con avg > 60s
  const frictionSteps = stepStats.filter((s) => s.avgMs > 60_000);

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Telemetria UX — App Tecnico</h1>
          <p className="text-sm text-muted-foreground">
            Punti di frizione, tempi per step e adozione delle feature.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={days} onValueChange={setDays}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Ultimo giorno</SelectItem>
              <SelectItem value="7">Ultimi 7gg</SelectItem>
              <SelectItem value="30">Ultimi 30gg</SelectItem>
              <SelectItem value="90">Ultimi 90gg</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Eventi totali</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{events.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Step monitorati</CardTitle>
            <Timer className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stepStats.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Step con frizione (&gt;60s)</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">{frictionSteps.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tempo medio per step</CardTitle>
        </CardHeader>
        <CardContent>
          {stepStats.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nessun dato di timing per il periodo selezionato.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Flow</TableHead>
                  <TableHead>Step</TableHead>
                  <TableHead className="text-right">Sessioni</TableHead>
                  <TableHead className="text-right">Tempo medio</TableHead>
                  <TableHead className="text-right">Tempo max</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stepStats.slice(0, 30).map((s) => (
                  <TableRow key={`${s.flow}-${s.step}`}>
                    <TableCell className="font-mono text-xs">{s.flow}</TableCell>
                    <TableCell className="font-medium">{s.step}</TableCell>
                    <TableCell className="text-right">{s.count}</TableCell>
                    <TableCell className={`text-right ${s.avgMs > 60_000 ? "text-amber-600 font-semibold" : ""}`}>
                      {formatMs(Math.round(s.avgMs))}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatMs(s.maxMs)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Eventi più frequenti</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead className="text-right">Conteggio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topEvents.map((e) => (
                <TableRow key={e.name}>
                  <TableCell className="font-mono text-xs">{e.name}</TableCell>
                  <TableCell className="text-right">{e.count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
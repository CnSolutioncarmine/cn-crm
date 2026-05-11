import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, startOfDay, endOfDay } from "date-fns";
import { it } from "date-fns/locale";
import { Download, AlertTriangle, Clock, Printer } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from "recharts";

interface HourlyDrillDownDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deviceId: string;
  date: string | null;
  focusHour?: number | null;
}

interface RawReading {
  id: string;
  reading_at: string;
  counter_mono: number | null;
  counter_color: number | null;
  device_status: string | null;
  ip_address: string | null;
}

interface DeltaRow {
  reading_at: string;
  counter_mono: number | null;
  counter_color: number | null;
  delta_mono: number;
  delta_color: number;
  delta_total: number;
  seconds_since_prev: number | null;
  rate_per_min: number | null;
  is_burst: boolean;
  is_off_hours: boolean;
  device_status: string | null;
}

const WORK_START = 7;
const WORK_END = 20;
const BURST_THRESHOLD_PAGES = 500;
const BURST_THRESHOLD_SECONDS = 60;

export function HourlyDrillDownDialog({
  open,
  onOpenChange,
  deviceId,
  date,
  focusHour,
}: HourlyDrillDownDialogProps) {
  const { data: readings = [], isLoading } = useQuery({
    queryKey: ["drill-down-readings", deviceId, date],
    queryFn: async () => {
      if (!date) return [];
      const start = startOfDay(new Date(date));
      const end = endOfDay(new Date(date));
      const { data } = await supabase
        .from("agent_readings_history")
        .select("id, reading_at, counter_mono, counter_color, device_status, ip_address")
        .eq("mps_device_id", deviceId)
        .gte("reading_at", start.toISOString())
        .lte("reading_at", end.toISOString())
        .order("reading_at", { ascending: true });
      return (data || []) as RawReading[];
    },
    enabled: open && !!date,
  });

  // Compute deltas + flags
  const deltas = useMemo<DeltaRow[]>(() => {
    const rows: DeltaRow[] = [];
    let prev: RawReading | null = null;
    for (const r of readings) {
      const d = new Date(r.reading_at);
      const hour = d.getHours();
      const isOffHours = hour < WORK_START || hour >= WORK_END;
      let dMono = 0, dColor = 0, secs: number | null = null, rate: number | null = null, isBurst = false;
      if (prev && prev.counter_mono != null && r.counter_mono != null) {
        dMono = Math.max(0, (r.counter_mono ?? 0) - (prev.counter_mono ?? 0));
        dColor = Math.max(0, (r.counter_color ?? 0) - (prev.counter_color ?? 0));
        secs = (d.getTime() - new Date(prev.reading_at).getTime()) / 1000;
        if (secs > 0) {
          rate = ((dMono + dColor) / secs) * 60;
          if (secs < BURST_THRESHOLD_SECONDS && (dMono + dColor) > BURST_THRESHOLD_PAGES) isBurst = true;
        }
      }
      rows.push({
        reading_at: r.reading_at,
        counter_mono: r.counter_mono,
        counter_color: r.counter_color,
        delta_mono: dMono,
        delta_color: dColor,
        delta_total: dMono + dColor,
        seconds_since_prev: secs,
        rate_per_min: rate,
        is_burst: isBurst,
        is_off_hours: isOffHours,
        device_status: r.device_status,
      });
      prev = r;
    }
    return rows;
  }, [readings]);

  // Hourly aggregates for chart
  const hourlyChart = useMemo(() => {
    const buckets = new Array(24).fill(0).map((_, h) => ({ ora: `${String(h).padStart(2, "0")}:00`, mono: 0, color: 0, hour: h }));
    deltas.forEach(d => {
      const h = new Date(d.reading_at).getHours();
      buckets[h].mono += d.delta_mono;
      buckets[h].color += d.delta_color;
    });
    return buckets;
  }, [deltas]);

  // Filter rows that produced prints
  const printingRows = useMemo(() => deltas.filter(d => d.delta_total > 0), [deltas]);
  const burstCount = useMemo(() => deltas.filter(d => d.is_burst).length, [deltas]);
  const offHoursPrints = useMemo(() => deltas.filter(d => d.is_off_hours && d.delta_total > 0), [deltas]);

  const totals = useMemo(() => {
    return {
      mono: deltas.reduce((s, d) => s + d.delta_mono, 0),
      color: deltas.reduce((s, d) => s + d.delta_color, 0),
      readings: deltas.length,
      printing: printingRows.length,
    };
  }, [deltas, printingRows]);

  const exportRawCSV = () => {
    if (!date) return;
    const headers = ["Ora", "Counter Mono", "Counter Colore", "Δ Mono", "Δ Colore", "Δ Totale", "Sec da prec.", "Rate pag/min", "Burst", "Fuori orario", "Stato"];
    const rows = deltas.map(d => [
      format(new Date(d.reading_at), "HH:mm:ss"),
      d.counter_mono ?? "",
      d.counter_color ?? "",
      d.delta_mono,
      d.delta_color,
      d.delta_total,
      d.seconds_since_prev?.toFixed(1) ?? "",
      d.rate_per_min?.toFixed(1) ?? "",
      d.is_burst ? "SÌ" : "",
      d.is_off_hours ? "SÌ" : "",
      d.device_status ?? "",
    ]);
    const csv = [headers.join(";"), ...rows.map(r => r.join(";"))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `letture_raw_${deviceId}_${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            Dettaglio stampe — {date ? format(new Date(date), "EEEE d MMMM yyyy", { locale: it }) : ""}
            {focusHour != null && <Badge variant="secondary">ore {String(focusHour).padStart(2, "0")}:00–{String(focusHour + 1).padStart(2, "0")}:00</Badge>}
          </DialogTitle>
          <DialogDescription>
            Letture raw minuto-per-minuto con delta calcolati e rilevazione anomalie
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Caricamento letture raw...</div>
        ) : deltas.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Nessuna lettura per questa data</div>
        ) : (
          <div className="space-y-3 overflow-hidden">
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              <div className="rounded-md border p-2 text-center">
                <div className="text-[10px] text-muted-foreground">Letture</div>
                <div className="text-sm font-bold font-mono">{totals.readings}</div>
              </div>
              <div className="rounded-md border p-2 text-center">
                <div className="text-[10px] text-muted-foreground">Stampe B/N</div>
                <div className="text-sm font-bold font-mono">{totals.mono.toLocaleString()}</div>
              </div>
              <div className="rounded-md border p-2 text-center">
                <div className="text-[10px] text-muted-foreground">Stampe Colore</div>
                <div className="text-sm font-bold font-mono text-primary">{totals.color.toLocaleString()}</div>
              </div>
              <div className={`rounded-md border p-2 text-center ${burstCount > 0 ? "border-destructive/40 bg-destructive/5" : ""}`}>
                <div className="text-[10px] text-muted-foreground">Burst &gt;500/60s</div>
                <div className={`text-sm font-bold font-mono ${burstCount > 0 ? "text-destructive" : ""}`}>{burstCount}</div>
              </div>
              <div className={`rounded-md border p-2 text-center ${offHoursPrints.length > 0 ? "border-warning/40 bg-warning/5" : ""}`}>
                <div className="text-[10px] text-muted-foreground">Fuori orario</div>
                <div className={`text-sm font-bold font-mono ${offHoursPrints.length > 0 ? "text-warning" : ""}`}>{offHoursPrints.length}</div>
              </div>
            </div>

            {/* Hourly chart */}
            <div className="rounded-md border p-2 bg-card">
              <div className="text-[10px] text-muted-foreground mb-1 px-2">Distribuzione per ora (B/N + Colore)</div>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={hourlyChart}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="ora" tick={{ fontSize: 9 }} interval={2} />
                  <YAxis tick={{ fontSize: 9 }} width={40} />
                  <RechartsTooltip
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                    formatter={(v: number) => v.toLocaleString()}
                  />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="mono" stackId="a" fill="hsl(var(--foreground))" name="B/N" />
                  <Bar dataKey="color" stackId="a" fill="hsl(var(--primary))" name="Colore" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Action bar */}
            <div className="flex items-center justify-between">
              <div className="text-xs text-muted-foreground">
                {printingRows.length} letture con stampa su {totals.readings} totali
              </div>
              <Button size="sm" variant="outline" onClick={exportRawCSV} className="gap-1 h-7 text-xs">
                <Download className="h-3 w-3" /> Esporta raw CSV
              </Button>
            </div>

            {/* Detail table */}
            <ScrollArea className="h-[40vh] rounded-md border">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="text-xs w-[100px]">Ora</TableHead>
                    <TableHead className="text-xs text-right">Δ B/N</TableHead>
                    <TableHead className="text-xs text-right">Δ Colore</TableHead>
                    <TableHead className="text-xs text-right">Tot.</TableHead>
                    <TableHead className="text-xs text-right">Da prec.</TableHead>
                    <TableHead className="text-xs text-right">Rate</TableHead>
                    <TableHead className="text-xs text-center w-[80px]">Flag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(focusHour != null ? deltas.filter(d => new Date(d.reading_at).getHours() === focusHour) : deltas).map((d, i) => {
                    const time = new Date(d.reading_at);
                    const hasPrint = d.delta_total > 0;
                    return (
                      <TableRow key={i} className={d.is_burst ? "bg-destructive/5" : d.is_off_hours && hasPrint ? "bg-warning/5" : ""}>
                        <TableCell className="font-mono text-xs whitespace-nowrap">
                          {format(time, "HH:mm:ss")}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {d.delta_mono > 0 ? <span className="font-semibold">+{d.delta_mono}</span> : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {d.delta_color > 0 ? <span className="font-semibold text-primary">+{d.delta_color}</span> : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold">
                          {d.delta_total > 0 ? d.delta_total : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                          {d.seconds_since_prev != null ? (d.seconds_since_prev < 60 ? `${d.seconds_since_prev.toFixed(0)}s` : `${(d.seconds_since_prev / 60).toFixed(1)}m`) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-[10px] text-muted-foreground">
                          {d.rate_per_min != null && d.rate_per_min > 0 ? `${d.rate_per_min.toFixed(0)}/min` : "—"}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            {d.is_burst && (
                              <Badge variant="destructive" className="text-[9px] h-4 px-1 gap-0.5">
                                <AlertTriangle className="h-2.5 w-2.5" /> Burst
                              </Badge>
                            )}
                            {d.is_off_hours && hasPrint && !d.is_burst && (
                              <Badge variant="outline" className="text-[9px] h-4 px-1 border-warning text-warning">
                                Fuori orario
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>

            <p className="text-[10px] text-muted-foreground">
              <Printer className="h-3 w-3 inline mr-1" />
              Burst = &gt;500 pagine in &lt;60 secondi (probabile job massivo). Fuori orario = stampe tra le {WORK_END}:00 e le {WORK_START}:00.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

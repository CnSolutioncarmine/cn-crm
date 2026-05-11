import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Clock, AlertTriangle, Moon, ChevronDown, ChevronUp } from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";
import { it } from "date-fns/locale";

interface HourlyPrintHeatmapProps {
  deviceId: string;
  days: number;
  onCellClick?: (date: string, hour: number) => void;
}

interface RawReading {
  reading_at: string;
  counter_mono: number | null;
  counter_color: number | null;
}

interface CellData {
  mono: number;
  color: number;
  total: number;
  date: string;
  hour: number;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const WORK_HOURS_START = 7;
const WORK_HOURS_END = 20;

export function HourlyPrintHeatmap({ deviceId, days, onCellClick }: HourlyPrintHeatmapProps) {
  const [expanded, setExpanded] = useState(false);
  // La heatmap mostra solo gli ultimi 15 giorni max (vista 5 ↔ 15),
  // indipendentemente dal range della tabella sottostante.
  const fetchDays = Math.min(Math.max(days, 15), 15);
  const MAX_FETCH_ROWS = 200000;
  const PAGE_SIZE = 1000;
  const { data: readings = [], isLoading } = useQuery({
    queryKey: ["hourly-heatmap-readings", deviceId, fetchDays],
    queryFn: async () => {
      const since = subDays(new Date(), fetchDays);
      const allRows: RawReading[] = [];
      let from = 0;

      while (allRows.length < MAX_FETCH_ROWS) {
        const to = Math.min(from + PAGE_SIZE - 1, MAX_FETCH_ROWS - 1);
        const { data, error } = await supabase
          .from("agent_readings_history")
          .select("reading_at, counter_mono, counter_color")
          .eq("mps_device_id", deviceId)
          .gte("reading_at", since.toISOString())
          .order("reading_at", { ascending: false })
          .range(from, to);

        if (error) throw error;

        const page = (data || []) as RawReading[];
        allRows.push(...page);

        if (page.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      return allRows.reverse();
    },
  });

  // Build hourly delta matrix: { date -> { hour -> {mono,color,total} } }
  const { matrix, dateList, maxValue, totals, suspicious } = useMemo(() => {
    const byDateHour = new Map<string, Map<number, { mono: number; color: number }>>();
    let prev: RawReading | null = null;
    let maxV = 0;
    let totalMono = 0;
    let totalColor = 0;
    let nightTotal = 0;
    let weekendTotal = 0;
    let burstCount = 0;

    // Soglia anti-anomalie: scarta delta irrealistici (reset contatore, letture corrotte)
    // Una stampante professionale stampa al massimo ~100 pag/min = 6.000 pag/h.
    // Soglia conservativa: 5.000 pagine in una singola finestra tra due letture.
    const MAX_REALISTIC_DELTA = 5000;

    for (const r of readings) {
      if (prev && prev.counter_mono != null && r.counter_mono != null) {
        let dMono = Math.max(0, (r.counter_mono ?? 0) - (prev.counter_mono ?? 0));
        let dColor = Math.max(0, (r.counter_color ?? 0) - (prev.counter_color ?? 0));
        // Scarta delta anomali (probabile reset contatore o lettura errata)
        if (dMono > MAX_REALISTIC_DELTA) dMono = 0;
        if (dColor > MAX_REALISTIC_DELTA) dColor = 0;
        if (dMono > 0 || dColor > 0) {
          const d = new Date(r.reading_at);
          const dateKey = format(d, "yyyy-MM-dd");
          const hour = d.getHours();
          const dow = d.getDay(); // 0=dom, 6=sab
          if (!byDateHour.has(dateKey)) byDateHour.set(dateKey, new Map());
          const hourMap = byDateHour.get(dateKey)!;
          const cur = hourMap.get(hour) || { mono: 0, color: 0 };
          cur.mono += dMono;
          cur.color += dColor;
          hourMap.set(hour, cur);

          totalMono += dMono;
          totalColor += dColor;
          if (hour < WORK_HOURS_START || hour >= WORK_HOURS_END) nightTotal += dMono + dColor;
          if (dow === 0 || dow === 6) weekendTotal += dMono + dColor;

          // Burst: >500 pagine in <60s tra due letture
          const dtSec = (new Date(r.reading_at).getTime() - new Date(prev.reading_at).getTime()) / 1000;
          if (dtSec > 0 && dtSec < 60 && (dMono + dColor) > 500) burstCount++;
        }
      }
      prev = r;
    }

    // Costruisci range continuo: dal primo all'ultimo giorno con letture,
    // includendo anche i giorni "vuoti" (senza stampe) per non saltarli nella heatmap.
    const dateKeys: string[] = [];
    if (readings.length > 0) {
      const firstDate = startOfDay(new Date(readings[0].reading_at));
      const lastDate = startOfDay(new Date(readings[readings.length - 1].reading_at));
      const cursor = new Date(firstDate);
      while (cursor <= lastDate) {
        dateKeys.push(format(cursor, "yyyy-MM-dd"));
        cursor.setDate(cursor.getDate() + 1);
      }
    }

    const result: CellData[][] = dateKeys.map(date => {
      const hourMap = byDateHour.get(date) || new Map();
      return HOURS.map(h => {
        const v = hourMap.get(h) || { mono: 0, color: 0 };
        const total = v.mono + v.color;
        if (total > maxV) maxV = total;
        return { mono: v.mono, color: v.color, total, date, hour: h };
      });
    });

    return {
      matrix: result,
      dateList: dateKeys,
      maxValue: maxV,
      totals: {
        mono: totalMono,
        color: totalColor,
        nightPercent: (totalMono + totalColor) > 0 ? Math.round((nightTotal / (totalMono + totalColor)) * 100) : 0,
        weekendPercent: (totalMono + totalColor) > 0 ? Math.round((weekendTotal / (totalMono + totalColor)) * 100) : 0,
      },
      suspicious: { burstCount, nightTotal, weekendTotal },
    };
  }, [readings]);

  // Pattern: most active hours
  const peakPattern = useMemo(() => {
    const hourTotals = new Array(24).fill(0);
    matrix.forEach(row => row.forEach(cell => { hourTotals[cell.hour] += cell.total; }));
    const indexed = hourTotals.map((v, i) => ({ hour: i, total: v }));
    indexed.sort((a, b) => b.total - a.total);
    const top3 = indexed.slice(0, 3).filter(x => x.total > 0);

    // Day of week pattern
    const dowTotals = new Array(7).fill(0);
    matrix.forEach((row, idx) => {
      const date = dateList[idx];
      const dow = new Date(date).getDay();
      row.forEach(cell => { dowTotals[dow] += cell.total; });
    });
    const dowNames = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
    const dowIndexed = dowTotals.map((v, i) => ({ dow: dowNames[i], total: v, isWeekend: i === 0 || i === 6 }));
    dowIndexed.sort((a, b) => b.total - a.total);

    return { top3, topDow: dowIndexed.slice(0, 3).filter(x => x.total > 0) };
  }, [matrix, dateList]);

  // Vibrant gradient: empty → cyan → green → yellow → orange → red
  const getCellStyle = (total: number): { background: string; border: string } => {
    if (total === 0 || maxValue === 0) {
      return { background: "hsl(var(--muted) / 0.4)", border: "1px solid hsl(var(--border) / 0.5)" };
    }
    const ratio = Math.min(1, total / maxValue);
    // Use HSL hue interpolation: 200 (cyan) → 140 (green) → 60 (yellow) → 25 (orange) → 0 (red)
    let hue: number;
    let sat: number;
    let light: number;
    if (ratio <= 0.15) {
      hue = 200; sat = 75; light = 70;
    } else if (ratio <= 0.35) {
      hue = 160; sat = 80; light = 50;
    } else if (ratio <= 0.55) {
      hue = 90; sat = 80; light = 48;
    } else if (ratio <= 0.75) {
      hue = 45; sat = 95; light = 52;
    } else if (ratio <= 0.9) {
      hue = 22; sat = 95; light = 52;
    } else {
      hue = 0; sat = 90; light = 48;
    }
    return {
      background: `hsl(${hue} ${sat}% ${light}%)`,
      border: `1px solid hsl(${hue} ${sat}% ${Math.max(20, light - 20)}%)`,
    };
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Caricamento heatmap...
        </CardContent>
      </Card>
    );
  }

  if (matrix.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Nessun dato di stampa nel periodo selezionato
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-2 border-primary/20 shadow-md">
      <CardHeader className="pb-3 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Heatmap stampe per ora
            <Badge variant="secondary" className="text-sm font-semibold">{dateList.length} gg · {totals.mono.toLocaleString()}+{totals.color.toLocaleString()} pagine</Badge>
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            {totals.nightPercent >= 10 && (
              <Badge variant="outline" className="gap-1 text-xs font-semibold border-2">
                <Moon className="h-3.5 w-3.5" />
                {totals.nightPercent}% fuori orario
              </Badge>
            )}
            {totals.weekendPercent >= 10 && (
              <Badge variant="outline" className="gap-1 text-xs font-semibold border-2">
                <Clock className="h-3.5 w-3.5" />
                {totals.weekendPercent}% nel weekend
              </Badge>
            )}
            {suspicious.burstCount > 0 && (
              <Badge variant="destructive" className="gap-1 text-xs font-semibold">
                <AlertTriangle className="h-3.5 w-3.5" />
                {suspicious.burstCount} burst
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-4">
        {/* Pattern summary */}
        {(peakPattern.top3.length > 0 || peakPattern.topDow.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-3">
              <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Ore di picco
              </div>
              <div className="flex flex-wrap gap-1.5">
                {peakPattern.top3.map(p => (
                  <Badge key={p.hour} variant="default" className="font-mono text-xs font-semibold py-1 px-2">
                    {String(p.hour).padStart(2, "0")}:00 — {p.total.toLocaleString()} pag
                  </Badge>
                ))}
              </div>
            </div>
            <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-3">
              <div className="text-xs uppercase tracking-wider font-bold text-primary mb-2 flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5" />
                Giorni più attivi
              </div>
              <div className="flex flex-wrap gap-1.5">
                {peakPattern.topDow.map(p => (
                  <Badge key={p.dow} variant={p.isWeekend ? "outline" : "default"} className="font-mono text-xs font-semibold py-1 px-2 border-2">
                    {p.dow} — {p.total.toLocaleString()} pag
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Heatmap grid */}
        <div className="overflow-x-auto rounded-lg border-2 bg-card p-3">
          <div className="inline-block min-w-full">
            {/* Header row with hours */}
            <div className="flex items-center gap-px mb-2 sticky top-0">
              <div className="w-[110px] shrink-0 text-foreground font-bold pr-2 text-right uppercase tracking-wide text-sm">GG \\ Ora</div>
              {HOURS.map(h => (
                <div key={h} className={`flex-1 min-w-[20px] text-center font-mono font-bold ${h < WORK_HOURS_START || h >= WORK_HOURS_END ? "text-muted-foreground/70" : "text-foreground"} text-sm`}>
                  {h % 3 === 0 ? String(h).padStart(2, "0") : "·"}
                </div>
              ))}
            </div>

            {/* Day rows — default 5 giorni, espandibile a 15 */}
            <TooltipProvider delayDuration={100}>
              {(() => {
                const visibleCount = expanded ? 15 : 5;
                const visibleMatrix = matrix.slice(-visibleCount);
                const offset = matrix.length - visibleMatrix.length;
                return visibleMatrix.map((row, idx) => {
                  const date = dateList[offset + idx];
                  const d = new Date(date);
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <div key={date} className={`flex items-center gap-px mb-1 rounded ${isWeekend ? "bg-muted/40" : ""}`}>
                      <div className={`w-[110px] shrink-0 font-bold pr-2 text-right whitespace-nowrap ${isWeekend ? "text-muted-foreground italic" : "text-foreground"} text-sm`}>
                        {format(d, "EEE dd/MM", { locale: it })}
                      </div>
                      {row.map(cell => {
                        const style = getCellStyle(cell.total);
                        return (
                          <Tooltip key={`${cell.date}-${cell.hour}`}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => cell.total > 0 && onCellClick?.(cell.date, cell.hour)}
                                style={{ background: style.background, border: style.border }}
                                className={`flex-1 min-w-[22px] h-7 rounded transition-all hover:ring-2 hover:ring-foreground hover:scale-125 hover:z-10 relative ${cell.total > 0 ? "cursor-pointer shadow-sm" : "cursor-default"}`}
                                aria-label={`${cell.date} ore ${cell.hour}: ${cell.total} pagine`}
                              />
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              <div className="font-medium">{format(d, "EEEE d MMMM", { locale: it })} · {String(cell.hour).padStart(2, "0")}:00–{String(cell.hour + 1).padStart(2, "0")}:00</div>
                              {cell.total > 0 ? (
                                <>
                                  <div className="font-mono">B/N: {cell.mono.toLocaleString()} · Col: {cell.color.toLocaleString()}</div>
                                  <div className="font-mono font-semibold">Tot: {cell.total.toLocaleString()} pag</div>
                                  <div className="text-muted-foreground">Click per dettaglio minuti</div>
                                </>
                              ) : (
                                <div className="text-muted-foreground">Nessuna stampa</div>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                  );
                });
              })()}
            </TooltipProvider>

            {/* Toggle espansione 5 ↔ 15 giorni */}
            {matrix.length > 5 && (
              <div className="flex justify-center mt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpanded(v => !v)}
                  className="gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  {expanded ? (
                    <>
                      <ChevronUp className="h-4 w-4" />
                      Mostra meno (5 giorni)
                    </>
                  ) : (
                    <>
                      <ChevronDown className="h-4 w-4" />
                      Mostra più giorni (fino a {Math.min(15, matrix.length)})
                    </>
                  )}
                </Button>
              </div>
            )}
            {matrix.length > 0 && matrix.length <= 5 && (
              <div className="flex justify-center mt-2">
                <span className="text-xs text-muted-foreground italic">
                  Solo {matrix.length} {matrix.length === 1 ? "giorno disponibile" : "giorni disponibili"} nello storico
                </span>
              </div>
            )}

            {/* Legend with vibrant gradient */}
            <div className="flex items-center gap-2 mt-3 text-muted-foreground flex-wrap text-sm">
              <span className="font-medium text-sm">Intensità:</span>
              <div className="flex items-center gap-1">
                <div className="h-4 w-5 rounded-sm border" style={{ background: "hsl(var(--muted) / 0.4)" }} />
                <span className="text-sm">0</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(200 75% 70%)" }} />
                <span className="text-sm">basso</span>
              </div>
              <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(160 80% 50%)" }} />
              <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(90 80% 48%)" }} />
              <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(45 95% 52%)" }} />
              <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(22 95% 52%)" }} />
              <div className="flex items-center gap-1">
                <div className="h-4 w-5 rounded-sm" style={{ background: "hsl(0 90% 48%)" }} />
                <span className="text-sm">alto</span>
              </div>
              <span className="ml-3 text-sm">Picco max: <span className="font-mono font-semibold text-foreground">{maxValue.toLocaleString()}</span> pag/h</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

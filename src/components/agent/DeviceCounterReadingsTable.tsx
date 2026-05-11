import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  List, Download, AlertTriangle, ChevronRight,
  Calendar, StickyNote, Plus, Wrench, Printer,
  Palette, Activity, ShieldAlert, Info,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { HourlyPrintHeatmap } from "./HourlyPrintHeatmap";
import { HourlyDrillDownDialog } from "./HourlyDrillDownDialog";

interface DeviceCounterReadingsTableProps {
  deviceId: string;
}

// Soglie di anomalia
const SPIKE_THRESHOLD = 5000;          // > 5k pagine in un giorno = picco
const GAP_DAYS_THRESHOLD = 3;          // > 3 giorni senza letture = gap
const COUNTER_VARIANCE_THRESHOLD = 0.3; // se una lettura differisce >30% dalla mediana del giorno = corrotta

interface RawReading {
  id: string;
  reading_at: string;
  counter_mono: number | null;
  counter_color: number | null;
  device_status: string | null;
  ip_address: string | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
}

interface DailyReading {
  date: string;
  // Counter "definitivo" del giorno = ultima lettura coerente
  counter_mono: number | null;
  counter_color: number | null;
  readings_count: number;
  valid_readings_count: number;
  has_corrupted: boolean;
  device_status: string | null;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  last_sync_at: string | null; // timestamp ISO dell'ultima lettura raw del giorno
}

interface DeltaInfo {
  deltaMono: number | null;
  deltaColor: number | null;
  anomaly: "spike" | "drop" | "gap" | "reset" | null;
  anomalyMsg: string | null;
  daysSincePrev: number | null;
}

interface TechNote {
  id: string;
  date: string;
  note: string;
  created_at: string;
}

interface TicketInfo {
  id: string;
  ticket_number: string;
  status: string;
  created_at: string;
}

/** Mediana di un array di numeri (ignora null) */
function median(values: number[]): number | null {
  const filtered = values.filter(v => v != null && Number.isFinite(v));
  if (!filtered.length) return null;
  const sorted = [...filtered].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function MiniToner({ label, level, color, textColor = "#fff" }: { label: string; level: number | null; color: string; textColor?: string }) {
  if (level == null) return <span className="text-[10px] text-muted-foreground/40">—</span>;
  const pct = Math.max(0, Math.min(100, level));
  const low = pct <= 15;
  const critical = pct <= 5;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={`relative flex items-center justify-center min-w-[34px] h-6 rounded-md px-1.5 shadow-sm ring-1 transition-transform hover:scale-105 ${
            critical ? "ring-destructive ring-2 animate-pulse" : low ? "ring-destructive/70" : "ring-black/10 dark:ring-white/10"
          }`}
          style={{ backgroundColor: color }}
        >
          <span
            className="text-[11px] font-bold font-mono tabular-nums leading-none drop-shadow-sm"
            style={{ color: textColor }}
          >
            {pct}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        <span className="font-semibold">Toner {label}:</span> <span className="font-mono">{pct}%</span>
        {low && <span className="text-destructive ml-1 font-semibold">· in esaurimento</span>}
      </TooltipContent>
    </Tooltip>
  );
}

export function DeviceCounterReadingsTable({ deviceId }: DeviceCounterReadingsTableProps) {
  const [period, setPeriod] = useState("90");
  const [drillDown, setDrillDown] = useState<{ open: boolean; date: string | null; hour: number | null }>({ open: false, date: null, hour: null });
  const [noteDialog, setNoteDialog] = useState<{ open: boolean; date: string; note: string }>({ open: false, date: "", note: "" });

  // Fetch readings
  const { data: rawReadings = [], isLoading } = useQuery({
    queryKey: ["device-counter-readings-table", deviceId, period],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - parseInt(period));
      const { data } = await supabase
        .from("agent_readings_history")
        .select("id, reading_at, counter_mono, counter_color, device_status, ip_address, toner_black, toner_cyan, toner_magenta, toner_yellow")
        .eq("mps_device_id", deviceId)
        .gte("reading_at", since.toISOString())
        .order("reading_at", { ascending: false });
      return (data || []) as RawReading[];
    },
  });

  // Related tickets
  const { data: relatedTickets = [] } = useQuery({
    queryKey: ["device-tickets", deviceId, period],
    queryFn: async () => {
      const { data: machine } = await supabase
        .from("machines").select("id").eq("mps_device_id", deviceId).maybeSingle();
      if (!machine) return [];
      const since = new Date();
      since.setDate(since.getDate() - parseInt(period));
      const { data } = await supabase
        .from("tickets")
        .select("id, ticket_number, status, created_at")
        .eq("machine_id", machine.id)
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false });
      return (data || []) as TicketInfo[];
    },
  });

  // Tech notes (localStorage)
  const [techNotes, setTechNotes] = useState<TechNote[]>(() => {
    try { return JSON.parse(localStorage.getItem(`tech-notes-${deviceId}`) || "[]"); }
    catch { return []; }
  });

  const saveNote = useCallback(() => {
    if (!noteDialog.date || !noteDialog.note.trim()) return;
    const newNote: TechNote = {
      id: crypto.randomUUID(),
      date: noteDialog.date,
      note: noteDialog.note.trim(),
      created_at: new Date().toISOString(),
    };
    const updated = [...techNotes, newNote];
    setTechNotes(updated);
    localStorage.setItem(`tech-notes-${deviceId}`, JSON.stringify(updated));
    setNoteDialog({ open: false, date: "", note: "" });
    toast.success("Nota tecnica salvata");
  }, [noteDialog, techNotes, deviceId]);

  const deleteNote = useCallback((noteId: string) => {
    const updated = techNotes.filter(n => n.id !== noteId);
    setTechNotes(updated);
    localStorage.setItem(`tech-notes-${deviceId}`, JSON.stringify(updated));
    toast.success("Nota rimossa");
  }, [techNotes, deviceId]);

  /**
   * Aggregazione giornaliera ROBUSTA:
   * - Per ogni giorno calcoliamo la mediana dei contatori (resistente a outlier)
   * - Filtriamo letture che differiscono >30% dalla mediana (corruzione/scambio device)
   * - Prendiamo l'ULTIMA lettura valida del giorno come snapshot definitivo
   */
  const dailyReadings = useMemo<DailyReading[]>(() => {
    const byDay = new Map<string, RawReading[]>();
    for (const r of rawReadings) {
      const day = format(new Date(r.reading_at), "yyyy-MM-dd");
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day)!.push(r);
    }

    const out: DailyReading[] = [];
    for (const [day, readings] of byDay.entries()) {
      const monoMedian = median(readings.map(r => r.counter_mono).filter(v => v != null) as number[]);
      const colorMedian = median(readings.map(r => r.counter_color).filter(v => v != null) as number[]);

      // Filtra letture corrotte (counter troppo distante dalla mediana del giorno)
      const isValid = (r: RawReading) => {
        if (r.counter_mono == null && r.counter_color == null) return false;
        if (monoMedian != null && r.counter_mono != null && monoMedian > 0) {
          const diff = Math.abs(r.counter_mono - monoMedian) / monoMedian;
          if (diff > COUNTER_VARIANCE_THRESHOLD) return false;
        }
        if (colorMedian != null && r.counter_color != null && colorMedian > 0) {
          const diff = Math.abs(r.counter_color - colorMedian) / colorMedian;
          if (diff > COUNTER_VARIANCE_THRESHOLD) return false;
        }
        return true;
      };

      const validReadings = readings.filter(isValid);
      // Ordiniamo cronologicamente per prendere l'ULTIMA del giorno
      const sortedAsc = [...validReadings].sort((a, b) => a.reading_at.localeCompare(b.reading_at));
      const last = sortedAsc[sortedAsc.length - 1] ?? readings[0]; // fallback se tutto corrotto

      out.push({
        date: day,
        counter_mono: last.counter_mono,
        counter_color: last.counter_color,
        readings_count: readings.length,
        valid_readings_count: validReadings.length,
        has_corrupted: validReadings.length < readings.length,
        device_status: last.device_status,
        toner_black: last.toner_black,
        toner_cyan: last.toner_cyan,
        toner_magenta: last.toner_magenta,
        toner_yellow: last.toner_yellow,
        last_sync_at: last.reading_at,
      });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [rawReadings]);

  // Deltas: differenza tra ULTIMA lettura del giorno e ULTIMA del giorno precedente con lettura valida
  const deltas = useMemo(() => {
    const map = new Map<string, DeltaInfo>();
    for (let i = 0; i < dailyReadings.length; i++) {
      const r = dailyReadings[i];
      if (i >= dailyReadings.length - 1) {
        map.set(r.date, { deltaMono: null, deltaColor: null, anomaly: null, anomalyMsg: null, daysSincePrev: null });
        continue;
      }
      const prev = dailyReadings[i + 1];
      const deltaMono = r.counter_mono != null && prev.counter_mono != null ? r.counter_mono - prev.counter_mono : null;
      const deltaColor = r.counter_color != null && prev.counter_color != null ? r.counter_color - prev.counter_color : null;
      const daysSincePrev = differenceInDays(new Date(r.date), new Date(prev.date));

      let anomaly: DeltaInfo["anomaly"] = null;
      let anomalyMsg: string | null = null;
      // Drop = contatore diminuito (reset / sostituzione macchina)
      if (deltaMono != null && deltaMono < -100) {
        anomaly = "reset";
        anomalyMsg = `Contatore diminuito di ${Math.abs(deltaMono).toLocaleString()} — possibile reset o sostituzione`;
      } else if (deltaMono != null && deltaMono > SPIKE_THRESHOLD) {
        anomaly = "spike";
        anomalyMsg = `Picco anomalo: ${deltaMono.toLocaleString()} pagine/giorno`;
      } else if (daysSincePrev > GAP_DAYS_THRESHOLD) {
        anomaly = "gap";
        anomalyMsg = `${daysSincePrev} giorni senza letture`;
      }
      map.set(r.date, { deltaMono, deltaColor, anomaly, anomalyMsg, daysSincePrev });
    }
    return map;
  }, [dailyReadings]);

  // KPI totali — esclude anomalie (reset/spike) per evitare totali falsati
  const totals = useMemo(() => {
    let totalMono = 0, totalColor = 0, anomalyCount = 0, validDays = 0;
    for (const r of dailyReadings) {
      const d = deltas.get(r.date);
      if (d?.anomaly) anomalyCount++;
      // Ignora i delta anomali nel totale
      if (d && d.anomaly !== "reset" && d.anomaly !== "spike") {
        if (d.deltaMono && d.deltaMono > 0) { totalMono += d.deltaMono; validDays++; }
        if (d.deltaColor && d.deltaColor > 0) totalColor += d.deltaColor;
      }
    }
    const avgMono = validDays > 0 ? Math.round(totalMono / validDays) : 0;
    const avgColor = validDays > 0 ? Math.round(totalColor / validDays) : 0;
    return { totalMono, totalColor, anomalyCount, avgMono, avgColor, days: dailyReadings.length, validDays };
  }, [dailyReadings, deltas]);

  // Tickets / notes by date
  const ticketsByDate = useMemo(() => {
    const map = new Map<string, TicketInfo[]>();
    for (const t of relatedTickets) {
      const day = format(new Date(t.created_at), "yyyy-MM-dd");
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(t);
    }
    return map;
  }, [relatedTickets]);

  const notesByDate = useMemo(() => {
    const map = new Map<string, TechNote[]>();
    for (const n of techNotes) {
      if (!map.has(n.date)) map.set(n.date, []);
      map.get(n.date)!.push(n);
    }
    return map;
  }, [techNotes]);

  // CSV export — raw, completo
  const exportRawCSV = useCallback(() => {
    const headers = [
      "Timestamp", "Data", "Ora", "Counter Mono", "Counter Colore",
      "Δ Mono", "Δ Colore", "Δ Totale", "Sec da prec.", "Rate pag/min",
      "Burst", "Fuori orario", "Stato", "IP",
    ];
    const sortedRaw = [...rawReadings].sort((a, b) => a.reading_at.localeCompare(b.reading_at));
    const rows: any[][] = [];
    let prev: typeof sortedRaw[0] | null = null;
    for (const r of sortedRaw) {
      const d = new Date(r.reading_at);
      const hour = d.getHours();
      const isOff = hour < 7 || hour >= 20;
      let dMono = 0, dColor = 0, secs: number | null = null, rate: number | null = null, isBurst = false;
      if (prev && prev.counter_mono != null && r.counter_mono != null) {
        dMono = Math.max(0, (r.counter_mono ?? 0) - (prev.counter_mono ?? 0));
        dColor = Math.max(0, (r.counter_color ?? 0) - (prev.counter_color ?? 0));
        secs = (d.getTime() - new Date(prev.reading_at).getTime()) / 1000;
        if (secs > 0) {
          rate = ((dMono + dColor) / secs) * 60;
          if (secs < 60 && (dMono + dColor) > 500) isBurst = true;
        }
      }
      rows.push([
        r.reading_at, format(d, "dd/MM/yyyy"), format(d, "HH:mm:ss"),
        r.counter_mono ?? "", r.counter_color ?? "",
        dMono, dColor, dMono + dColor,
        secs?.toFixed(1) ?? "", rate?.toFixed(1) ?? "",
        isBurst ? "SÌ" : "", isOff && (dMono + dColor) > 0 ? "SÌ" : "",
        r.device_status ?? "", r.ip_address ?? "",
      ]);
      prev = r;
    }
    const csv = [headers.join(";"), ...rows.map(r => r.join(";"))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `letture_${deviceId}_${format(new Date(), "yyyyMMdd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Esportate ${rows.length} letture`);
  }, [rawReadings, deviceId]);

  // Conta letture corrotte totali per banner
  const corruptedDays = dailyReadings.filter(d => d.has_corrupted).length;

  return (
    <TooltipProvider delayDuration={150}>
      <Card className="overflow-hidden">
        <CardHeader className="pb-3 bg-gradient-to-r from-muted/40 via-muted/20 to-transparent border-b">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <List className="h-4 w-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-sm leading-tight">Letture contatori</CardTitle>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {totals.days} {totals.days === 1 ? "giorno" : "giorni"} · {rawReadings.length.toLocaleString()} letture raw
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">Ultimi 30 giorni</SelectItem>
                  <SelectItem value="90">Ultimi 90 giorni</SelectItem>
                  <SelectItem value="180">Ultimi 6 mesi</SelectItem>
                  <SelectItem value="365">Ultimo anno</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline" size="sm"
                className="h-8 text-xs gap-1.5"
                onClick={exportRawCSV}
                disabled={rawReadings.length === 0}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {/* Banner integrità dati */}
          {corruptedDays > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5">
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-amber-900 dark:text-amber-200">
                  Rilevate letture incoerenti in {corruptedDays} {corruptedDays === 1 ? "giorno" : "giorni"}
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-200/70 mt-0.5">
                  I contatori mostrati sono filtrati per ignorare valori anomali (probabile cambio macchina o reset). I delta sono calcolati sulle letture coerenti.
                </p>
              </div>
            </div>
          )}

          {/* KPI Strip — sempre visibile, design migliorato */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div className="rounded-xl border bg-card p-3 hover:border-foreground/20 transition-colors">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Stampe B/N</p>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">{totals.totalMono.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground mt-1.5">
                <span className="font-medium">{totals.avgMono.toLocaleString()}</span> /giorno medio
              </p>
            </div>
            <div className="rounded-xl border bg-card p-3 hover:border-primary/30 transition-colors">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Palette className="h-3.5 w-3.5 text-primary" />
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Stampe Colore</p>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none text-primary">{totals.totalColor.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground mt-1.5">
                <span className="font-medium">{totals.avgColor.toLocaleString()}</span> /giorno medio
              </p>
            </div>
            <div className="rounded-xl border bg-card p-3 hover:border-foreground/20 transition-colors">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Interventi</p>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">{relatedTickets.length}</p>
              <p className="text-[10px] text-muted-foreground mt-1.5">tecnici nel periodo</p>
            </div>
            <div className={`rounded-xl border p-3 transition-colors ${totals.anomalyCount > 0 ? "border-destructive/40 bg-destructive/5 hover:border-destructive/60" : "bg-card hover:border-foreground/20"}`}>
              <div className="flex items-center gap-1.5 mb-1.5">
                <AlertTriangle className={`h-3.5 w-3.5 ${totals.anomalyCount > 0 ? "text-destructive" : "text-muted-foreground"}`} />
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Anomalie</p>
              </div>
              <p className={`text-2xl font-bold font-mono tabular-nums leading-none ${totals.anomalyCount > 0 ? "text-destructive" : ""}`}>
                {totals.anomalyCount}
              </p>
              <p className="text-[10px] text-muted-foreground mt-1.5">picchi · cali · gap</p>
            </div>
          </div>

          {/* Heatmap — sempre visibile */}
          {!isLoading && rawReadings.length > 0 && (
            <HourlyPrintHeatmap
              deviceId={deviceId}
              days={parseInt(period)}
              onCellClick={(date, hour) => setDrillDown({ open: true, date, hour })}
            />
          )}

          {/* Tabella unificata */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Activity className="h-6 w-6 text-muted-foreground/40 animate-pulse" />
              <p className="text-sm text-muted-foreground">Caricamento letture...</p>
            </div>
          ) : dailyReadings.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-xl bg-muted/20">
              <Calendar className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-foreground">Nessuna lettura nel periodo</p>
              <p className="text-xs text-muted-foreground mt-1">Prova ad aumentare il range temporale</p>
            </div>
          ) : (
            <div className="rounded-xl border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40 border-b">
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground whitespace-nowrap h-9">Giorno</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-right h-9">Contatore B/N</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-right h-9">Δ B/N</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-right h-9">Contatore Colore</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-right h-9">Δ Colore</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-center h-9">Toner K/C/M/Y</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-center h-9">Eventi</TableHead>
                      <TableHead className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground text-right w-[60px] h-9"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dailyReadings.map((r) => {
                      const d = deltas.get(r.date);
                      const dayTickets = ticketsByDate.get(r.date);
                      const dayNotes = notesByDate.get(r.date);
                      const date = new Date(r.date);
                      const dow = date.getDay();
                      const isWeekend = dow === 0 || dow === 6;
                      const isToday = format(new Date(), "yyyy-MM-dd") === r.date;

                      // Stile riga in base a severità
                      let rowClass = "cursor-pointer transition-colors group";
                      if (d?.anomaly === "reset" || d?.anomaly === "spike") {
                        rowClass += " bg-destructive/[0.04] hover:bg-destructive/[0.08]";
                      } else if (d?.anomaly === "gap") {
                        rowClass += " bg-amber-500/[0.04] hover:bg-amber-500/[0.08]";
                      } else if (r.has_corrupted) {
                        rowClass += " bg-amber-500/[0.02] hover:bg-muted/40";
                      } else {
                        rowClass += " hover:bg-muted/40";
                      }

                      return (
                        <TableRow
                          key={r.date}
                          className={rowClass}
                          onClick={() => setDrillDown({ open: true, date: r.date, hour: null })}
                        >
                          {/* Data */}
                          <TableCell className="py-2.5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {isToday && <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />}
                              <div className="flex flex-col">
                                <span className={`text-xs font-semibold ${isWeekend ? "italic text-muted-foreground" : ""}`}>
                                  {format(date, "EEE d MMM", { locale: it })}
                                </span>
                                <span className="text-[10px] text-muted-foreground tabular-nums flex items-center gap-1.5">
                                  {r.last_sync_at && (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <span className="inline-flex items-center gap-0.5 px-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
                                          <Activity className="h-2.5 w-2.5" />
                                          {format(new Date(r.last_sync_at), "HH:mm")}
                                        </span>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p className="text-xs">Ultima sync: {format(new Date(r.last_sync_at), "HH:mm:ss")}</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                  <span>{r.valid_readings_count}/{r.readings_count}</span>
                                  {r.has_corrupted && (
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className="h-2.5 w-2.5 text-amber-600" />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p className="text-xs">{r.readings_count - r.valid_readings_count} letture incoerenti escluse</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                </span>
                              </div>
                            </div>
                          </TableCell>

                          {/* Counter Mono */}
                          <TableCell className="py-2.5 text-right font-mono text-sm tabular-nums font-semibold text-foreground">
                            {r.counter_mono?.toLocaleString() ?? "—"}
                          </TableCell>

                          {/* Δ Mono */}
                          <TableCell className="py-2.5 text-right">
                            {d?.deltaMono != null && d.deltaMono > 0 ? (
                              <Badge
                                className={`text-[11px] font-mono tabular-nums px-2 py-0 h-5 font-bold border-transparent ${
                                  d.deltaMono > SPIKE_THRESHOLD
                                    ? "bg-destructive text-destructive-foreground shadow-sm"
                                    : "bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900"
                                }`}
                              >
                                +{d.deltaMono.toLocaleString()}
                              </Badge>
                            ) : d?.deltaMono != null && d.deltaMono < 0 ? (
                              <Badge className="text-[11px] font-mono tabular-nums px-2 py-0 h-5 font-bold bg-destructive text-destructive-foreground border-transparent">
                                {d.deltaMono.toLocaleString()}
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/50">—</span>
                            )}
                          </TableCell>

                          {/* Counter Color */}
                          <TableCell className="py-2.5 text-right font-mono text-sm tabular-nums font-semibold text-primary">
                            {r.counter_color?.toLocaleString() ?? "—"}
                          </TableCell>

                          {/* Δ Color */}
                          <TableCell className="py-2.5 text-right">
                            {d?.deltaColor != null && d.deltaColor > 0 ? (
                              <Badge className="text-[11px] font-mono tabular-nums px-2 py-0 h-5 font-bold bg-primary text-primary-foreground border-transparent shadow-sm">
                                +{d.deltaColor.toLocaleString()}
                              </Badge>
                            ) : d?.deltaColor != null && d.deltaColor < 0 ? (
                              <Badge className="text-[11px] font-mono tabular-nums px-2 py-0 h-5 font-bold bg-destructive text-destructive-foreground border-transparent">
                                {d.deltaColor.toLocaleString()}
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-muted-foreground/50">—</span>
                            )}
                          </TableCell>

                          {/* Toners inline */}
                          <TableCell className="py-2.5">
                            <div className="flex items-center justify-center gap-1.5">
                              <MiniToner label="Nero" level={r.toner_black} color="#1a1a1a" textColor="#fff" />
                              <MiniToner label="Ciano" level={r.toner_cyan} color="#0891b2" textColor="#fff" />
                              <MiniToner label="Magenta" level={r.toner_magenta} color="#db2777" textColor="#fff" />
                              <MiniToner label="Giallo" level={r.toner_yellow} color="#facc15" textColor="#000" />
                            </div>
                          </TableCell>

                          {/* Eventi */}
                          <TableCell className="py-2.5">
                            <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              {d?.anomaly && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge
                                      variant={d.anomaly === "gap" ? "outline" : "destructive"}
                                      className="text-[9px] h-5 px-1.5 gap-0.5 capitalize"
                                    >
                                      <AlertTriangle className="h-2.5 w-2.5" />
                                      {d.anomaly}
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent><p className="text-xs max-w-[240px]">{d.anomalyMsg}</p></TooltipContent>
                                </Tooltip>
                              )}
                              {dayTickets && dayTickets.length > 0 && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge variant="outline" className="text-[9px] gap-0.5 h-5 px-1.5 border-blue-500/40 text-blue-600 dark:text-blue-400">
                                      <Wrench className="h-2.5 w-2.5" />{dayTickets.length}
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <div className="space-y-1">
                                      {dayTickets.map(t => (
                                        <p key={t.id} className="text-xs"><span className="font-mono">{t.ticket_number}</span> · {t.status}</p>
                                      ))}
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {dayNotes && dayNotes.length > 0 && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Badge variant="outline" className="text-[9px] gap-0.5 h-5 px-1.5 border-yellow-500/40 text-yellow-700 dark:text-yellow-400">
                                      <StickyNote className="h-2.5 w-2.5" />{dayNotes.length}
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <div className="space-y-1.5 max-w-[260px]">
                                      {dayNotes.map(n => (
                                        <div key={n.id} className="text-xs border-l-2 border-yellow-500 pl-2">
                                          <p>{n.note}</p>
                                          <button className="text-destructive text-[10px] underline mt-0.5" onClick={() => deleteNote(n.id)}>
                                            Elimina
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost" size="icon"
                                    className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => setNoteDialog({ open: true, date: r.date, note: "" })}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent><p className="text-xs">Aggiungi nota</p></TooltipContent>
                              </Tooltip>
                            </div>
                          </TableCell>

                          {/* Drill-down arrow */}
                          <TableCell className="py-2.5 text-right">
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all inline" />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {dailyReadings.length > 0 && (
            <p className="text-muted-foreground text-center flex items-center justify-center gap-1.5 text-sm">
              <Info className="h-3 w-3" />
              Click su una riga per vedere il dettaglio minuto-per-minuto
            </p>
          )}
        </CardContent>

        {/* Drill-down dialog */}
        <HourlyDrillDownDialog
          open={drillDown.open}
          onOpenChange={(open) => setDrillDown(prev => ({ ...prev, open }))}
          deviceId={deviceId}
          date={drillDown.date}
          focusHour={drillDown.hour}
        />

        {/* Note dialog */}
        <Dialog open={noteDialog.open} onOpenChange={open => !open && setNoteDialog({ open: false, date: "", note: "" })}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-sm flex items-center gap-2">
                <StickyNote className="h-4 w-4" />
                Nota tecnica — {noteDialog.date ? format(new Date(noteDialog.date), "dd/MM/yyyy", { locale: it }) : ""}
              </DialogTitle>
            </DialogHeader>
            <Textarea
              placeholder="Es: Sostituito tamburo nero, reset contatore..."
              value={noteDialog.note}
              onChange={e => setNoteDialog(p => ({ ...p, note: e.target.value }))}
              rows={3}
            />
            <DialogFooter>
              <Button size="sm" onClick={saveNote} disabled={!noteDialog.note.trim()}>Salva nota</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    </TooltipProvider>
  );
}

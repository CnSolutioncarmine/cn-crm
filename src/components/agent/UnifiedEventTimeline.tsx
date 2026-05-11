import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Bell,
  Truck,
  Activity,
  Ticket,
  Package,
  Network,
  CheckCircle2,
  Clock,
  Filter,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

type EventType = "panel" | "alert" | "delivery" | "reading" | "ticket" | "supply" | "config";

interface TimelineEvent {
  id: string;
  type: EventType;
  at: string;
  title: string;
  description?: string;
  severity?: "info" | "warning" | "critical" | "success";
  meta?: Record<string, any>;
}

const TYPE_CONFIG: Record<
  EventType,
  { label: string; icon: any; color: string; bg: string; ring: string }
> = {
  panel: {
    label: "Pannello",
    icon: MessageSquare,
    color: "text-indigo-700 dark:text-indigo-300",
    bg: "bg-indigo-500/15",
    ring: "ring-indigo-500/40",
  },
  alert: {
    label: "Alert",
    icon: Bell,
    color: "text-destructive",
    bg: "bg-destructive/15",
    ring: "ring-destructive/40",
  },
  delivery: {
    label: "Consegne",
    icon: Truck,
    color: "text-blue-700 dark:text-blue-300",
    bg: "bg-blue-500/15",
    ring: "ring-blue-500/40",
  },
  reading: {
    label: "Letture",
    icon: Activity,
    color: "text-emerald-700 dark:text-emerald-300",
    bg: "bg-emerald-500/15",
    ring: "ring-emerald-500/40",
  },
  ticket: {
    label: "Ticket",
    icon: Ticket,
    color: "text-purple-700 dark:text-purple-300",
    bg: "bg-purple-500/15",
    ring: "ring-purple-500/40",
  },
  supply: {
    label: "Toner",
    icon: Package,
    color: "text-amber-700 dark:text-amber-300",
    bg: "bg-amber-500/15",
    ring: "ring-amber-500/40",
  },
  config: {
    label: "Config",
    icon: Network,
    color: "text-slate-700 dark:text-slate-300",
    bg: "bg-slate-500/15",
    ring: "ring-slate-500/40",
  },
};

interface Props {
  mpsDeviceId: string;
  serialNumber?: string | null;
  days?: number;
}

export function UnifiedEventTimeline({ mpsDeviceId, serialNumber, days = 60 }: Props) {
  const [filters, setFilters] = useState<Set<EventType>>(new Set());

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["unified-timeline", mpsDeviceId, serialNumber, days],
    queryFn: async (): Promise<TimelineEvent[]> => {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const [alertsRes, deliveriesRes, readingsRes, suppliesRes, panelRes] = await Promise.all([
        supabase
          .from("agent_alerts")
          .select("id, title, message, severity, created_at, resolved_at, alert_type")
          .eq("mps_device_id", mpsDeviceId)
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("agent_supply_deliveries")
          .select("id, supply_type, supply_name, quantity, status, delivery_type, created_at, delivered_date, toner_installed, installed_at")
          .or(
            `mps_device_id.eq.${mpsDeviceId}${
              serialNumber ? `,serial_number.eq.${serialNumber}` : ""
            }`
          )
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("agent_readings_history")
          .select("id, reading_at, counter_mono, counter_color, device_status")
          .eq("mps_device_id", mpsDeviceId)
          .gte("reading_at", since)
          .order("reading_at", { ascending: false })
          .limit(20),
        supabase
          .from("mps_device_supplies_history")
          .select("id, supply_description, supply_color, level_pct, recorded_at")
          .eq("mps_device_id", mpsDeviceId)
          .gte("recorded_at", since)
          .order("recorded_at", { ascending: false })
          .limit(30),
        supabase
          .from("mps_device_cache")
          .select("panel_message, last_error_message, device_status, device_status_description, last_update, updated_at")
          .eq("mps_device_id", mpsDeviceId)
          .maybeSingle(),
      ]);

      const events: TimelineEvent[] = [];

      // Panel message (current snapshot from mps_device_cache)
      const panel: any = panelRes.data;
      if (panel) {
        const ts = panel.last_update || panel.updated_at || new Date().toISOString();
        if (panel.panel_message) {
          const translated = translateMPSMessage(panel.panel_message);
          events.push({
            id: `panel-msg-${ts}`,
            type: "panel",
            at: ts,
            title: `Messaggio pannello operatore`,
            description: translated,
            severity: "info",
            meta: { raw: panel.panel_message, current: true },
          });
        }
        if (panel.last_error_message) {
          events.push({
            id: `panel-err-${ts}`,
            type: "panel",
            at: ts,
            title: `Errore pannello operatore`,
            description: translateMPSMessage(panel.last_error_message),
            severity: "critical",
            meta: { raw: panel.last_error_message, current: true },
          });
        }
        if (
          panel.device_status_description &&
          panel.device_status_description !== panel.panel_message
        ) {
          events.push({
            id: `panel-status-${ts}`,
            type: "panel",
            at: ts,
            title: `Stato dispositivo`,
            description: translateMPSMessage(panel.device_status_description),
            severity: panel.device_status === "error" ? "warning" : "info",
            meta: { current: true },
          });
        }
      }

      // Alerts
      for (const a of alertsRes.data || []) {
        events.push({
          id: `alert-${a.id}`,
          type: "alert",
          at: a.created_at,
          title: a.title,
          description: (a as any).message || undefined,
          severity:
            a.severity === "critical"
              ? "critical"
              : a.severity === "warning"
              ? "warning"
              : "info",
          meta: { resolved: !!a.resolved_at },
        });
      }

      // Deliveries
      for (const d of deliveriesRes.data || []) {
        events.push({
          id: `delivery-${d.id}`,
          type: "delivery",
          at: d.created_at,
          title: `${d.delivery_type === "scorta" ? "Scorta" : "Anticipo"}: ${
            d.supply_name || d.supply_type
          } x${d.quantity}`,
          description: `Stato: ${
            d.status === "pending"
              ? "in attesa"
              : d.status === "shipped"
              ? "spedito"
              : "consegnato"
          }${d.toner_installed ? " • installato" : ""}`,
          severity: d.toner_installed ? "success" : "info",
        });
      }

      // Readings (only first per day)
      const readingsByDay = new Map<string, any>();
      for (const r of readingsRes.data || []) {
        const day = r.reading_at.slice(0, 10);
        if (!readingsByDay.has(day)) readingsByDay.set(day, r);
      }
      for (const r of readingsByDay.values()) {
        events.push({
          id: `reading-${r.id}`,
          type: "reading",
          at: r.reading_at,
          title: `Lettura: mono ${r.counter_mono?.toLocaleString() || "—"} • colore ${
            r.counter_color?.toLocaleString() || "—"
          }`,
          severity: "info",
        });
      }

      // Supply changes (only when level >> previous)
      const suppliesSorted = (suppliesRes.data || []).sort(
        (a: any, b: any) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
      );
      const lastBySupply = new Map<string, number>();
      for (const s of suppliesSorted) {
        const key = `${s.supply_description}-${s.supply_color}`;
        const prev = lastBySupply.get(key);
        if (prev != null && (s.level_pct || 0) - prev > 30) {
          events.push({
            id: `supply-${s.id}`,
            type: "supply",
            at: s.recorded_at,
            title: `Sostituzione ${s.supply_description || s.supply_color || "consumabile"}`,
            description: `Livello da ${prev}% → ${s.level_pct}%`,
            severity: "success",
          });
        }
        lastBySupply.set(key, s.level_pct || 0);
      }

      // Sort by date desc
      return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    },
  });

  const filteredEvents = useMemo(() => {
    if (filters.size === 0) return events;
    return events.filter((e) => filters.has(e.type));
  }, [events, filters]);

  const counts = useMemo(() => {
    const c: Partial<Record<EventType, number>> = {};
    for (const e of events) c[e.type] = (c[e.type] || 0) + 1;
    return c;
  }, [events]);

  // Group filtered events by day for clearer reading
  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEvent[]>();
    for (const e of filteredEvents) {
      const day = e.at.slice(0, 10);
      if (!map.has(day)) map.set(day, []);
      map.get(day)!.push(e);
    }
    return Array.from(map.entries());
  }, [filteredEvents]);

  const toggleFilter = (t: EventType) => {
    const next = new Set(filters);
    if (next.has(t)) next.delete(t);
    else next.add(t);
    setFilters(next);
  };

  const formatDayHeader = (day: string) => {
    const d = new Date(day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Oggi";
    if (d.toDateString() === yesterday.toDateString()) return "Ieri";
    return format(d, "EEEE dd MMMM yyyy", { locale: it });
  };

  return (
    <Card className="border-2 shadow-md">
      <CardHeader className="pb-3 bg-gradient-to-r from-primary/10 to-transparent border-b">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Timeline eventi unificata
            <Badge variant="outline" className="text-xs h-6 font-bold">
              {filteredEvents.length} eventi
            </Badge>
          </CardTitle>
          {filters.size > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs font-semibold"
              onClick={() => setFilters(new Set())}
            >
              Reset filtri
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span className="text-xs font-semibold uppercase tracking-wide">Filtri:</span>
          </div>
          {(Object.keys(TYPE_CONFIG) as EventType[]).map((t) => {
            const cfg = TYPE_CONFIG[t];
            const Icon = cfg.icon;
            const active = filters.has(t);
            const n = counts[t] || 0;
            return (
              <button
                key={t}
                onClick={() => toggleFilter(t)}
                disabled={n === 0}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border-2 transition-all",
                  n === 0 && "opacity-40 cursor-not-allowed",
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : `${cfg.bg} ${cfg.color} border-transparent hover:border-current/30`
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {cfg.label}
                <span className={cn("ml-0.5 px-1.5 py-0 rounded-full text-[10px]", active ? "bg-primary-foreground/20" : "bg-background/60")}>
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Caricamento...</p>
        ) : filteredEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            Nessun evento nel periodo selezionato
          </p>
        ) : (
          <ScrollArea className="h-[500px] pr-3">
            <div className="space-y-5">
              {grouped.map(([day, dayEvents]) => (
                <div key={day}>
                  {/* Day header */}
                  <div className="flex items-center gap-2 mb-2 sticky top-0 bg-card/95 backdrop-blur-sm z-10 py-1">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-2 py-0.5 rounded-full bg-muted">
                      {formatDayHeader(day)}
                    </span>
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                      {dayEvents.length}
                    </Badge>
                    <div className="h-px flex-1 bg-border" />
                  </div>

                  <div className="relative pl-8">
                    {/* vertical line */}
                    <div className="absolute left-[14px] top-1 bottom-1 w-0.5 bg-gradient-to-b from-border via-border to-transparent" />
                    {dayEvents.map((e) => {
                      const cfg = TYPE_CONFIG[e.type];
                      const Icon = cfg.icon;
                      const isPanel = e.type === "panel";
                      const isCritical = e.severity === "critical";
                      return (
                        <div key={e.id} className="relative pb-3 last:pb-0">
                          <div
                            className={cn(
                              "absolute -left-[26px] top-1 h-7 w-7 rounded-full flex items-center justify-center ring-2 ring-background shadow-sm",
                              cfg.bg,
                              isCritical && "animate-pulse"
                            )}
                          >
                            <Icon className={cn("h-3.5 w-3.5", cfg.color)} />
                          </div>
                          <div
                            className={cn(
                              "rounded-lg border-2 p-3 transition-colors",
                              isPanel
                                ? "border-indigo-500/30 bg-indigo-500/5 dark:bg-indigo-500/10"
                                : isCritical
                                ? "border-destructive/40 bg-destructive/5"
                                : "border-border bg-card hover:bg-muted/40"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={cn("text-sm font-bold", cfg.color)}>{e.title}</span>
                                  {e.meta?.current && (
                                    <Badge variant="outline" className="text-[9px] h-4 font-bold border-primary text-primary">
                                      ATTUALE
                                    </Badge>
                                  )}
                                  {isCritical && (
                                    <Badge variant="destructive" className="text-[9px] h-4 font-bold gap-0.5">
                                      <AlertTriangle className="h-2.5 w-2.5" />
                                      CRITICO
                                    </Badge>
                                  )}
                                  {e.severity === "warning" && (
                                    <Badge className="text-[9px] h-4 font-bold bg-amber-500 hover:bg-amber-600 text-white">
                                      ATTENZIONE
                                    </Badge>
                                  )}
                                  {e.severity === "success" && (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  )}
                                  {e.meta?.resolved && (
                                    <Badge variant="secondary" className="text-[9px] h-4 font-bold">
                                      RISOLTO
                                    </Badge>
                                  )}
                                </div>
                                {e.description && (
                                  <p className={cn(
                                    "mt-1.5 text-sm",
                                    isPanel
                                      ? "font-mono font-semibold text-foreground bg-background/60 rounded px-2 py-1 border border-indigo-500/20"
                                      : "text-muted-foreground"
                                  )}>
                                    {e.description}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span className="text-xs font-mono font-bold text-foreground">
                                  {format(new Date(e.at), "HH:mm", { locale: it })}
                                </span>
                                <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                  {formatDistanceToNow(new Date(e.at), { addSuffix: true, locale: it })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertTriangle, TrendingDown, RefreshCw, Package } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  mpsDeviceId: string;
  companyId: string;
  deviceBrand?: string | null;
  deviceModel?: string | null;
  currentLevels: {
    toner_black?: number | null;
    toner_cyan?: number | null;
    toner_magenta?: number | null;
    toner_yellow?: number | null;
    waste_toner?: number | null;
  };
}

// Map color key → DB color values (case-insensitive match)
const COLOR_MATCH: Record<string, string[]> = {
  toner_black: ["black", "nero", "k"],
  toner_cyan: ["cyan", "ciano", "c"],
  toner_magenta: ["magenta", "m"],
  toner_yellow: ["yellow", "giallo", "y"],
  waste_toner: ["notavailable", "waste", "vaschetta", ""],
};

const SUPPLY_KEYS = [
  { key: "toner_black", name: "Nero", dot: "bg-gray-800", bar: "bg-gray-800", type: "toner" },
  { key: "toner_cyan", name: "Ciano", dot: "bg-cyan-500", bar: "bg-cyan-500", type: "toner" },
  { key: "toner_magenta", name: "Magenta", dot: "bg-pink-500", bar: "bg-pink-500", type: "toner" },
  { key: "toner_yellow", name: "Giallo", dot: "bg-yellow-400", bar: "bg-yellow-400", type: "toner" },
  { key: "waste_toner", name: "Vaschetta Recupero", dot: "bg-stone-500", bar: "bg-stone-500", type: "waste" },
] as const;

export default function DeviceSupplyForecast({ mpsDeviceId, companyId, deviceBrand, deviceModel, currentLevels }: Props) {
  const { data: readings = [] } = useQuery({
    queryKey: ["device-supply-forecast", mpsDeviceId],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const { data } = await supabase
        .from("agent_readings_history")
        .select("toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, counter_mono, counter_color, reading_at")
        .eq("mps_device_id", mpsDeviceId)
        .gte("reading_at", since.toISOString())
        .order("reading_at", { ascending: true })
        .limit(500);
      return data || [];
    },
    enabled: !!mpsDeviceId,
  });

  // Calcola pagine medie/giorno dai contatori (fallback quando il livello toner non scende)
  const pagesPerDayFromCounters = useMemo(() => {
    if (readings.length < 2) return null;
    const first = readings[0] as any;
    const last = readings[readings.length - 1] as any;
    const days = (new Date(last.reading_at).getTime() - new Date(first.reading_at).getTime()) / (1000 * 60 * 60 * 24);
    if (days < 1) return null;
    const fMono = Number(first.counter_mono) || 0;
    const lMono = Number(last.counter_mono) || 0;
    const fColor = Number(first.counter_color) || 0;
    const lColor = Number(last.counter_color) || 0;
    const totalDelta = Math.max(0, (lMono - fMono)) + Math.max(0, (lColor - fColor));
    if (totalDelta <= 0) return null;
    return { mono: (lMono - fMono) / days, color: (lColor - fColor) / days, total: totalDelta / days };
  }, [readings]);

  const { data: installations = [] } = useQuery({
    queryKey: ["supply-installations", mpsDeviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("device_supply_installations")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .eq("company_id", companyId)
        .order("installed_at", { ascending: false });
      return data || [];
    },
    enabled: !!mpsDeviceId && !!companyId,
  });

  // Specifiche consumabili compatibili col modello/brand corrente
  const { data: specs = [] } = useQuery({
    queryKey: ["consumable-specs-forecast", deviceBrand, deviceModel],
    queryFn: async () => {
      if (!deviceBrand) return [];
      const { data } = await supabase
        .from("consumable_specifications")
        .select("part_number, consumable_type, color, yield_pages, compatible_models, brand")
        .eq("is_active", true)
        .ilike("brand", deviceBrand);
      const list = data || [];
      if (!deviceModel) return list;
      const modelUpper = deviceModel.toUpperCase();
      return list.filter((s: any) =>
        Array.isArray(s.compatible_models) &&
        s.compatible_models.some((m: string) => modelUpper.includes(m.toUpperCase()) || m.toUpperCase().includes(modelUpper))
      );
    },
    enabled: !!deviceBrand,
    staleTime: 10 * 60 * 1000,
  });

  const forecasts = useMemo(() => {
    return SUPPLY_KEYS.map(({ key, name, dot, bar, type }) => {
      const level = currentLevels[key as keyof typeof currentLevels];
      if (level == null) return null;

      const vals = readings
        .filter((r: any) => r[key] != null)
        .map((r: any) => ({ t: new Date(r.reading_at).getTime(), v: r[key] as number }));

      let dailyRatePct: number | null = null;
      if (vals.length >= 2 && vals[0].v > vals[vals.length - 1].v) {
        const days = (vals[vals.length - 1].t - vals[0].t) / (1000 * 60 * 60 * 24);
        if (days > 0) {
          const r = (vals[0].v - vals[vals.length - 1].v) / days;
          if (r > 0) dailyRatePct = r;
        }
      }

      const matchColors = COLOR_MATCH[key] || [];
      // Toner color → toner | ink_cartridge; Waste → waste_toner | maintenance_kit
      const targetTypes = type === "waste"
        ? ["waste_toner", "maintenance_kit"]
        : ["toner", "ink_cartridge"];
      const spec = specs.find((s: any) => {
        const sType = (s.consumable_type || "").toLowerCase();
        const sColor = (s.color || "").toLowerCase();
        return targetTypes.includes(sType) && matchColors.includes(sColor);
      });
      const yieldPages: number | null = spec?.yield_pages ?? null;
      const partNumber: string | null = spec?.part_number ?? null;

      let daysRemaining: number | null = null;
      let pagesRemaining: number | null = null;
      let pagesPerDay: number | null = null;
      let estimateSource: "telemetry" | "counters" | null = null;

      // 1) Stima preferita: dal calo del livello toner (più precisa)
      if (dailyRatePct != null && dailyRatePct > 0) {
        daysRemaining = Math.round(level / dailyRatePct);
        if (yieldPages) {
          pagesRemaining = Math.round((level / 100) * yieldPages);
          pagesPerDay = Math.round((dailyRatePct / 100) * yieldPages);
        }
        estimateSource = "telemetry";
      }
      // 2) Fallback: usa contatori stampante + yield del PN
      else if (yieldPages && pagesPerDayFromCounters) {
        pagesRemaining = Math.round((level / 100) * yieldPages);
        // Per il colore usa volume colore, per il nero/waste volume totale
        const isColor = ["toner_cyan", "toner_magenta", "toner_yellow"].includes(key);
        const rate = isColor
          ? (pagesPerDayFromCounters.color || pagesPerDayFromCounters.total)
          : pagesPerDayFromCounters.total;
        if (rate > 0) {
          pagesPerDay = Math.round(rate);
          daysRemaining = Math.round(pagesRemaining / rate);
          estimateSource = "counters";
        }
      }
      // 3) Stima statica: solo pagine residue (senza data)
      else if (yieldPages) {
        pagesRemaining = Math.round((level / 100) * yieldPages);
      }

      let exhaustionDate: Date | null = null;
      if (daysRemaining != null && daysRemaining >= 0) {
        exhaustionDate = new Date();
        exhaustionDate.setDate(exhaustionDate.getDate() + daysRemaining);
      }

      const replacements = type === "waste"
        ? installations.filter((i: any) => i.supply_type === "waste").length
        : installations.filter((i: any) => i.supply_color === key.replace("toner_", "") && i.supply_type === "toner").length;

      return {
        name, level, daysRemaining, dailyRatePct, dot, bar, replacements,
        yieldPages, partNumber, pagesRemaining, pagesPerDay, exhaustionDate, estimateSource,
      };
    }).filter(Boolean) as Array<{
      name: string; level: number; daysRemaining: number | null;
      dailyRatePct: number | null; dot: string; bar: string; replacements: number;
      yieldPages: number | null; partNumber: string | null;
      pagesRemaining: number | null; pagesPerDay: number | null;
      exhaustionDate: Date | null; estimateSource: "telemetry" | "counters" | null;
    }>;
  }, [readings, currentLevels, installations, specs, pagesPerDayFromCounters]);

  if (forecasts.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Previsione esaurimento & Sostituzioni toner
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {forecasts.map((f) => {
            const urgency = f.daysRemaining != null && f.daysRemaining <= 3
              ? "critical" : f.daysRemaining != null && f.daysRemaining <= 7
              ? "warning" : "ok";

            return (
              <div
                key={f.name}
                className={`p-3 rounded-lg border ${
                  urgency === "critical" ? "border-destructive/50 bg-destructive/5" :
                  urgency === "warning" ? "border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10" :
                  "bg-muted/30"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${f.dot}`} />
                    <span className="font-medium text-sm">{f.name}</span>
                    {f.partNumber && (
                      <Badge variant="outline" className="text-[10px] font-mono px-1 py-0">
                        {f.partNumber}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {f.daysRemaining != null && (
                      <Badge
                        variant={urgency === "critical" ? "destructive" : urgency === "warning" ? "secondary" : "outline"}
                        className="text-xs"
                      >
                        {urgency === "critical" ? <AlertTriangle className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                        ~{f.daysRemaining}gg
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="mb-2">
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${f.level <= 5 ? "bg-destructive" : f.level <= 15 ? "bg-yellow-500" : f.bar}`}
                      style={{ width: `${Math.max(f.level, 2)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>Livello: <strong className="text-foreground">{f.level}%</strong></span>
                    {f.dailyRatePct != null && (
                      <span>Consumo: ~{f.dailyRatePct.toFixed(1)}%/giorno</span>
                    )}
                  </div>
                </div>

                {f.yieldPages != null && (
                  <div className="mb-2 grid grid-cols-2 gap-1.5 text-xs bg-background/60 rounded p-2 border">
                    <div className="flex items-center gap-1">
                      <Package className="h-3 w-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Capacità nominale:</span>
                      <strong>{f.yieldPages.toLocaleString()}p</strong>
                    </div>
                    {f.pagesRemaining != null && (
                      <div>
                        <span className="text-muted-foreground">Stampe residue: </span>
                        <strong className={urgency === "critical" ? "text-destructive" : "text-foreground"}>
                          {f.pagesRemaining.toLocaleString()}
                        </strong>
                      </div>
                    )}
                    {f.pagesPerDay != null && f.pagesPerDay > 0 && (
                      <div className="col-span-2 text-muted-foreground">
                        ~{f.pagesPerDay.toLocaleString()} pagine/giorno
                      </div>
                    )}
                    {f.exhaustionDate && (
                      <div className="col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-border/50 mt-1">
                        <div>
                          <span className="text-muted-foreground">Esaurimento previsto: </span>
                          <strong className={urgency === "critical" ? "text-destructive" : "text-foreground"}>
                            {format(f.exhaustionDate, "d MMM yyyy", { locale: it })}
                          </strong>
                        </div>
                        {f.estimateSource && (
                          <Badge variant="outline" className="text-[9px] px-1 py-0 font-normal">
                            {f.estimateSource === "telemetry" ? "telemetria" : "contatori"}
                          </Badge>
                        )}
                      </div>
                    )}
                    {!f.exhaustionDate && f.pagesRemaining != null && (
                      <div className="col-span-2 text-[10px] text-muted-foreground italic pt-1 border-t border-border/50 mt-1">
                        Data esaurimento disponibile dopo qualche giorno di telemetria
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RefreshCw className="h-3 w-3" />
                  <span>Sostituzioni rilevate: <strong className="text-foreground">{f.replacements}</strong></span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}


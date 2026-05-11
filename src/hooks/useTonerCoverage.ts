import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { subDays, format } from "date-fns";

/**
 * Calcolo copertura toner per singolo colore.
 * Metodo IBRIDO:
 *   1. "Tra sostituzioni" (preciso): se sono presenti almeno 2 installazioni dello stesso colore
 *      in agent_supply_deliveries, calcola pagine stampate tra le due e confronta con la resa
 *      nominale @5% (consumable_specifications.yield_pages).
 *      Copertura% = 5 * (yield_nominale / pagine_reali_per_cartuccia)
 *   2. "Delta livelli" (rapido, fallback): usa agent_readings_history sugli ultimi 60gg.
 *      Copertura% = (delta_livello_% / pagine_stampate) * yield_nominale@5% / 100 * 5
 *      Se yield_nominale assente: copertura non normalizzata, indicativa.
 */

export type CoverageMethod = "between_replacements" | "level_delta";

export interface TonerCoverageItem {
  color: "black" | "cyan" | "magenta" | "yellow";
  label: string;
  hex: string;
  currentLevel: number;
  /** Copertura calcolata in % (4.2 = 4,2%) */
  coveragePercent: number | null;
  /** Resa nominale @5% (pagine) dalla scheda consumabile, se disponibile */
  nominalYield: number | null;
  /** Pagine effettive per cartuccia rilevate */
  realPagesPerCartridge: number | null;
  /** Pagine al 1% di livello consumato (utile per stime rapide) */
  pagesPerPercent: number;
  /** Stima pagine rimanenti dato il livello attuale */
  estimatedPagesRemaining: number;
  /** Stima giorni rimanenti dato il consumo medio */
  estimatedDaysRemaining: number;
  /** Consumo medio % al giorno */
  consumptionPerDay: number;
  /** Metodo usato per il calcolo */
  method: CoverageMethod;
  /** Numero di campioni usati nel calcolo */
  samples: number;
}

interface UseTonerCoverageOptions {
  serialNumber?: string | null;
  mpsDeviceId?: string | null;
  brand?: string | null;
  model?: string | null;
  companyId?: string | null;
  /** Giorni di storico per il metodo delta livelli (default 60) */
  windowDays?: number;
}

interface UseTonerCoverageResult {
  coverage: TonerCoverageItem[];
  loading: boolean;
  averageCoverage: number | null;
  method: CoverageMethod | null;
}

type ReadingRow = {
  reading_at: string;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  counter_mono: number | null;
  counter_color: number | null;
};

const COLORS: Array<{
  key: "toner_black" | "toner_cyan" | "toner_magenta" | "toner_yellow";
  color: TonerCoverageItem["color"];
  label: string;
  hex: string;
  counter: "mono" | "color" | "both";
  consumableType: string;
}> = [
  { key: "toner_black", color: "black", label: "Nero", hex: "#1a1a1a", counter: "both", consumableType: "toner_black" },
  { key: "toner_cyan", color: "cyan", label: "Ciano", hex: "#06b6d4", counter: "color", consumableType: "toner_cyan" },
  { key: "toner_magenta", color: "magenta", label: "Magenta", hex: "#ec4899", counter: "color", consumableType: "toner_magenta" },
  { key: "toner_yellow", color: "yellow", label: "Giallo", hex: "#eab308", counter: "color", consumableType: "toner_yellow" },
];

function pagesForCounter(
  first: ReadingRow,
  last: ReadingRow,
  counter: "mono" | "color" | "both"
): number {
  if (counter === "both") {
    return Math.max(
      0,
      ((last.counter_mono || 0) - (first.counter_mono || 0)) +
        ((last.counter_color || 0) - (first.counter_color || 0))
    );
  }
  if (counter === "mono") {
    return Math.max(0, (last.counter_mono || 0) - (first.counter_mono || 0));
  }
  return Math.max(0, (last.counter_color || 0) - (first.counter_color || 0));
}

export function useTonerCoverage(opts: UseTonerCoverageOptions): UseTonerCoverageResult {
  const { serialNumber, mpsDeviceId, brand, model, companyId, windowDays = 60 } = opts;
  const [coverage, setCoverage] = useState<TonerCoverageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<CoverageMethod | null>(null);

  const hasSource = Boolean(serialNumber || mpsDeviceId);

  useEffect(() => {
    if (!hasSource) {
      setCoverage([]);
      setMethod(null);
      return;
    }

    let cancelled = false;

    (async () => {
      setLoading(true);

      // === 1) Lookup yield nominale per ogni colore (consumable_specifications) ===
      const yieldByColor: Record<string, number | null> = {
        toner_black: null,
        toner_cyan: null,
        toner_magenta: null,
        toner_yellow: null,
      };
      if (brand && model && companyId) {
        try {
          const { data: specs } = await supabase
            .from("consumable_specifications")
            .select("color, consumable_type, yield_pages, compatible_models, brand")
            .eq("is_active", true)
            .or(`company_id.eq.${companyId},company_id.is.null`)
            .ilike("brand", brand);
          (specs || []).forEach((s: any) => {
            const compat = Array.isArray(s.compatible_models) ? s.compatible_models : [];
            const modelMatches = !compat.length || compat.some((m: string) =>
              m && model.toLowerCase().includes(String(m).toLowerCase())
            );
            if (!modelMatches) return;
            const c = String(s.color || "").toLowerCase();
            const map: Record<string, string> = {
              black: "toner_black", k: "toner_black", nero: "toner_black",
              cyan: "toner_cyan", c: "toner_cyan", ciano: "toner_cyan",
              magenta: "toner_magenta", m: "toner_magenta",
              yellow: "toner_yellow", y: "toner_yellow", giallo: "toner_yellow",
            };
            const k = map[c];
            if (k && s.yield_pages && !yieldByColor[k]) {
              yieldByColor[k] = Number(s.yield_pages);
            }
          });
        } catch {
          // best-effort
        }
      }

      // === 2) Tenta metodo "tra sostituzioni" ===
      const replacementResults: TonerCoverageItem[] = [];
      try {
        const filterField = mpsDeviceId ? "mps_device_id" : "serial_number";
        const filterValue = mpsDeviceId || serialNumber!;
        const { data: deliveries } = await supabase
          .from("agent_supply_deliveries")
          .select("supply_type, installed_at, level_before_install, level_after_install, consumable_spec_id")
          .eq(filterField, filterValue)
          .eq("toner_installed", true)
          .order("installed_at", { ascending: true });

        // raggruppa per supply_type
        const byType = new Map<string, any[]>();
        (deliveries || []).forEach((d: any) => {
          if (!d.installed_at) return;
          const arr = byType.get(d.supply_type) || [];
          arr.push(d);
          byType.set(d.supply_type, arr);
        });

        // per ogni colore con almeno 2 installazioni, leggi i contatori al momento delle install
        for (const c of COLORS) {
          const installs = byType.get(c.consumableType);
          if (!installs || installs.length < 2) continue;

          const last = installs[installs.length - 1];
          const prev = installs[installs.length - 2];

          // pagine al momento delle due installazioni
          const ts = (d: any) => new Date(d.installed_at).toISOString();
          const fetchReadingNear = async (when: string) => {
            const { data } = await supabase
              .from("agent_readings_history")
              .select("reading_at, counter_mono, counter_color")
              .eq(filterField, filterValue)
              .lte("reading_at", when)
              .order("reading_at", { ascending: false })
              .limit(1);
            return data?.[0] as ReadingRow | undefined;
          };

          const r1 = await fetchReadingNear(ts(prev));
          const r2 = await fetchReadingNear(ts(last));
          if (!r1 || !r2) continue;

          const realPages = pagesForCounter(r1 as any, r2 as any, c.counter);
          if (realPages <= 0) continue;

          const nominal = yieldByColor[c.consumableType];
          // Copertura% = 5 * (yield_nominale / pagine_reali)
          const coveragePercent = nominal ? Math.round(((5 * nominal) / realPages) * 100) / 100 : null;

          replacementResults.push({
            color: c.color,
            label: c.label,
            hex: c.hex,
            currentLevel: 0, // riempito dopo dal level_delta o cache
            coveragePercent,
            nominalYield: nominal,
            realPagesPerCartridge: realPages,
            pagesPerPercent: Math.round(realPages / 100),
            estimatedPagesRemaining: 0,
            estimatedDaysRemaining: 0,
            consumptionPerDay: 0,
            method: "between_replacements",
            samples: installs.length,
          });
        }
      } catch {
        // best-effort
      }

      // === 3) Metodo "delta livelli" su agent_readings_history ===
      const since = format(subDays(new Date(), windowDays), "yyyy-MM-dd");

      const fetchReadings = async (field: "mps_device_id" | "serial_number", value: string) => {
        const { data } = await supabase
          .from("agent_readings_history")
          .select("reading_at, toner_black, toner_cyan, toner_magenta, toner_yellow, counter_mono, counter_color")
          .gte("reading_at", since)
          .eq(field, value)
          .order("reading_at", { ascending: true });
        return (data || []) as ReadingRow[];
      };

      let readings: ReadingRow[] = [];
      if (mpsDeviceId) readings = await fetchReadings("mps_device_id", mpsDeviceId);
      if (readings.length < 2 && serialNumber) {
        readings = await fetchReadings("serial_number", serialNumber);
      }

      // dedup per giorno
      const byDay = new Map<string, ReadingRow>();
      for (const r of readings) {
        byDay.set(format(new Date(r.reading_at), "yyyy-MM-dd"), r);
      }
      const dailyReadings = Array.from(byDay.values());

      const deltaResults: TonerCoverageItem[] = [];
      if (dailyReadings.length >= 2) {
        for (const c of COLORS) {
          const valid = dailyReadings.filter((r) => r[c.key] != null && (r[c.key] as number) > 0);
          if (valid.length < 2) continue;

          // trova punto di partenza dopo l'ultima sostituzione (incremento > 20%)
          let startIdx = 0;
          for (let i = 1; i < valid.length; i++) {
            if ((valid[i][c.key] as number) - (valid[i - 1][c.key] as number) > 20) {
              startIdx = i;
            }
          }
          const first = valid[startIdx];
          const last = valid[valid.length - 1];
          const drop = (first[c.key] as number) - (last[c.key] as number);
          if (drop <= 0) continue;

          const days = Math.max(
            1,
            (new Date(last.reading_at).getTime() - new Date(first.reading_at).getTime()) / 86400000
          );
          const consumptionPerDay = Math.round((drop / days) * 100) / 100;

          const totalPages = pagesForCounter(first, last, c.counter);
          const pagesPerPercent = drop > 0 && totalPages > 0 ? Math.round(totalPages / drop) : 0;
          const currentLevel = last[c.key] as number;

          // Resa effettiva piena cartuccia (estrapolata)
          const fullCartridgePages = pagesPerPercent * 100;
          const nominal = yieldByColor[c.key];
          // Copertura% = 5 * (nominal / fullCartridgePages); se manca nominal, fallback grezzo
          // === GUARD RAIL: l'estrapolazione è affidabile solo con campioni significativi ===
          // Servono almeno: drop ≥ 5% del livello toner E almeno 100 pagine stampate.
          // Senza questi minimi, l'errore di misura del livello (±1%) amplifica del 100x.
          const MIN_DROP_PERCENT = 5;
          const MIN_TOTAL_PAGES = 100;
          const reliableSample = drop >= MIN_DROP_PERCENT && totalPages >= MIN_TOTAL_PAGES;

          let coveragePercent: number | null = null;
          if (reliableSample) {
            if (nominal && fullCartridgePages > 0) {
              const raw = (5 * nominal) / fullCartridgePages;
              // Sanity clamp: copertura realistica 0.1% – 50%. Oltre = dato non attendibile.
              coveragePercent = raw >= 0.1 && raw <= 50
                ? Math.round(raw * 100) / 100
                : null;
            } else if (totalPages > 0) {
              const raw = (drop / totalPages) * 100;
              coveragePercent = raw >= 0.1 && raw <= 50
                ? Math.round(raw * 100) / 100
                : null;
            }
          }

          deltaResults.push({
            color: c.color,
            label: c.label,
            hex: c.hex,
            currentLevel: Math.round(currentLevel),
            coveragePercent,
            nominalYield: nominal,
            realPagesPerCartridge: reliableSample && fullCartridgePages > 0 ? fullCartridgePages : null,
            pagesPerPercent,
            estimatedPagesRemaining: pagesPerPercent > 0 ? pagesPerPercent * currentLevel : 0,
            estimatedDaysRemaining: consumptionPerDay > 0 ? Math.round(currentLevel / consumptionPerDay) : 0,
            consumptionPerDay,
            method: "level_delta",
            samples: valid.length,
          });
        }
      }

      if (cancelled) return;

      // === 4) Merge: priorità "between_replacements", arricchimento con dati delta ===
      const merged: TonerCoverageItem[] = [];
      const colorsSeen = new Set<string>();

      for (const r of replacementResults) {
        const dr = deltaResults.find((d) => d.color === r.color);
        merged.push({
          ...r,
          currentLevel: dr?.currentLevel ?? r.currentLevel,
          consumptionPerDay: dr?.consumptionPerDay ?? 0,
          estimatedDaysRemaining: dr?.estimatedDaysRemaining ?? 0,
          estimatedPagesRemaining: r.realPagesPerCartridge && dr
            ? Math.round((r.realPagesPerCartridge * dr.currentLevel) / 100)
            : 0,
        });
        colorsSeen.add(r.color);
      }
      for (const d of deltaResults) {
        if (!colorsSeen.has(d.color)) merged.push(d);
      }

      const overallMethod: CoverageMethod | null =
        replacementResults.length > 0 ? "between_replacements"
        : deltaResults.length > 0 ? "level_delta"
        : null;

      setCoverage(merged);
      setMethod(overallMethod);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [hasSource, mpsDeviceId, serialNumber, brand, model, companyId, windowDays]);

  const validValues = coverage.map((c) => c.coveragePercent).filter((v): v is number => v != null && v > 0);
  const averageCoverage = validValues.length > 0
    ? Math.round((validValues.reduce((s, v) => s + v, 0) / validValues.length) * 100) / 100
    : null;

  return { coverage, loading, averageCoverage, method };
}
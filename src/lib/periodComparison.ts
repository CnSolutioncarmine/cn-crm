import { useMemo } from "react";

/**
 * Genera dati per overlay "periodo corrente vs periodo precedente" sui grafici.
 * Allinea i punti del periodo precedente sulle stesse date del periodo corrente.
 */
export function usePeriodComparison<T extends { reading_at: string }>(
  readings: T[],
  days: number,
  enabled: boolean
) {
  return useMemo(() => {
    if (!enabled || readings.length === 0) return null;

    const now = new Date();
    const periodMs = days * 24 * 60 * 60 * 1000;
    const currentStart = new Date(now.getTime() - periodMs);
    const previousStart = new Date(now.getTime() - 2 * periodMs);

    const current = readings.filter((r) => new Date(r.reading_at) >= currentStart);
    const previous = readings.filter((r) => {
      const t = new Date(r.reading_at);
      return t >= previousStart && t < currentStart;
    });

    return { current, previous, currentStart, previousStart };
  }, [readings, days, enabled]);
}

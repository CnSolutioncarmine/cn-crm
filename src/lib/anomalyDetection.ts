/**
 * Anomaly detection for MPS device readings.
 * Detects:
 *  - Counter resets/jumps (negative delta or huge spike)
 *  - Toner sudden drops without explained replacement (drop > 30% in <2 readings)
 *  - Consumption spikes (z-score > 2.5 on per-day delta)
 */

export type AnomalyType = "counter_reset" | "counter_spike" | "toner_drop" | "consumption_spike";

export interface Anomaly {
  type: AnomalyType;
  field: string;
  date: string; // reading_at iso
  message: string;
  severity: "warning" | "critical";
}

interface Reading {
  reading_at: string;
  counter_mono?: number | null;
  counter_color?: number | null;
  toner_black?: number | null;
  toner_cyan?: number | null;
  toner_magenta?: number | null;
  toner_yellow?: number | null;
}

function mean(arr: number[]) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}
function stddev(arr: number[]) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(mean(arr.map((x) => (x - m) ** 2)));
}

export function detectAnomalies(readings: Reading[]): Anomaly[] {
  const anomalies: Anomaly[] = [];
  if (readings.length < 3) return anomalies;

  const sorted = [...readings].sort(
    (a, b) => new Date(a.reading_at).getTime() - new Date(b.reading_at).getTime()
  );

  // Counter analysis
  for (const counter of ["counter_mono", "counter_color"] as const) {
    const deltasPerDay: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const prev = (sorted[i - 1] as any)[counter];
      const cur = (sorted[i] as any)[counter];
      if (prev == null || cur == null) continue;

      const delta = cur - prev;
      const days = Math.max(
        0.1,
        (new Date(sorted[i].reading_at).getTime() -
          new Date(sorted[i - 1].reading_at).getTime()) /
          (1000 * 60 * 60 * 24)
      );
      const dailyDelta = delta / days;

      // Negative jump = reset/manomissione
      if (delta < -100) {
        anomalies.push({
          type: "counter_reset",
          field: counter,
          date: sorted[i].reading_at,
          message: `Contatore ${counter === "counter_mono" ? "B/N" : "colore"} sceso di ${Math.abs(delta).toLocaleString()} pagine — possibile reset/sostituzione`,
          severity: "critical",
        });
      }

      if (delta >= 0 && days > 0) deltasPerDay.push(dailyDelta);
    }

    // Z-score on daily deltas
    if (deltasPerDay.length >= 5) {
      const m = mean(deltasPerDay);
      const sd = stddev(deltasPerDay);
      if (sd > 0) {
        let i = 1;
        for (let k = 0; k < deltasPerDay.length; k++) {
          const z = (deltasPerDay[k] - m) / sd;
          if (z > 2.5 && deltasPerDay[k] > m * 2) {
            // Find corresponding reading
            // skip; map index roughly
            const idx = k + 1;
            if (sorted[idx]) {
              anomalies.push({
                type: "consumption_spike",
                field: counter,
                date: sorted[idx].reading_at,
                message: `Picco consumo ${counter === "counter_mono" ? "B/N" : "colore"}: ${Math.round(deltasPerDay[k])} pag/gg (media ${Math.round(m)})`,
                severity: "warning",
              });
            }
          }
        }
      }
    }
  }

  // Toner analysis
  for (const toner of ["toner_black", "toner_cyan", "toner_magenta", "toner_yellow"] as const) {
    for (let i = 1; i < sorted.length; i++) {
      const prev = (sorted[i - 1] as any)[toner];
      const cur = (sorted[i] as any)[toner];
      if (prev == null || cur == null) continue;
      const delta = cur - prev;
      // Sudden drop > 30 percentage points (and not a refill = positive delta)
      if (delta < -30) {
        anomalies.push({
          type: "toner_drop",
          field: toner,
          date: sorted[i].reading_at,
          message: `Toner ${toner.replace("toner_", "").toUpperCase()}: drop ${Math.abs(delta)}% non spiegato`,
          severity: "warning",
        });
      }
    }
  }

  return anomalies;
}

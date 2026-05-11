/**
 * Helpers for "Genera Fatture" page traffic-light status per contract row.
 */

export type SemaforoStatus = "ok" | "estimated" | "warning" | "missing" | "inconsistent" | "n/a";

export interface SemaforoCell {
  status: SemaforoStatus;
  amount: number;
  label: string;
  tooltip: string;
  missingDetails?: Array<{
    serial: string;
    brand?: string;
    model?: string;
    period?: string;
  }>;
}

export interface ContractSemaforo {
  canone: SemaforoCell;
  bw: SemaforoCell;
  color: SemaforoCell;
  excess: SemaforoCell;
  overall: SemaforoStatus;
  total: number;
  isReady: boolean;
  hasEstimates: boolean;
  hasMissing: boolean;
  hasInconsistent?: boolean;
  /** True quando l'utente ha forzato la fatturazione nonostante letture mancanti. */
  isOverridden?: boolean;
  /** Motivazione fornita per il bypass letture mancanti. */
  overrideReason?: string;
}

const fmtEur = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

const cellNA = (label: string, tooltip: string): SemaforoCell => ({
  status: "n/a",
  amount: 0,
  label,
  tooltip,
});

/**
 * Computes the four traffic-light cells for a contract returned by usePendingBilling.
 */
export function computeContractSemaforo(contract: any): ContractSemaforo {
  const isFinanced = !!contract.isFinanced;
  const validation = contract._validation as
    | { status: "ok" | "estimated" | "mismatch" | "missing_readings"; messages: string[] }
    | undefined;
  const override = contract._billingOverride as
    | { reason: string; userName?: string; at?: string }
    | undefined;
  const missingMachines = (contract._missingMachines || []) as Array<{
    counterType: "bw" | "color";
    serialNumber: string;
    brand?: string;
    model?: string;
    periodFrom: string;
    periodTo: string;
  }>;

  const fmtPeriod = (from: string, to: string) => {
    try {
      const f = new Date(from);
      const t = new Date(to);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${pad(f.getDate())}/${pad(f.getMonth() + 1)}/${f.getFullYear()} → ${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()}`;
    } catch {
      return `${from} → ${to}`;
    }
  };

  const missingByKind = (kind: "bw" | "color") =>
    missingMachines
      .filter((m) => m.counterType === kind)
      .map((m) => ({
        serial: m.serialNumber,
        brand: m.brand,
        model: m.model,
        period: fmtPeriod(m.periodFrom, m.periodTo),
      }));

  // ===== CANONE =====
  let canone: SemaforoCell;
  if (isFinanced) {
    canone = cellNA("Finanziato", "Contratto finanziato: nessun canone in fattura");
  } else if (!contract.feeRows || contract.feeRows.length === 0) {
    canone = {
      status: "missing",
      amount: 0,
      label: "Mancante",
      tooltip: "Nessuna riga canone generata per il periodo selezionato",
    };
  } else {
    const isProRata = (contract.feeRows || []).some(
      (r: any) =>
        r.notes?.toLowerCase().includes("pro-rata") ||
        r.description?.toLowerCase().includes("pro-rata"),
    );
    canone = {
      status: isProRata ? "estimated" : "ok",
      amount: contract.feeAmount || 0,
      label: fmtEur(contract.feeAmount || 0),
      tooltip: isProRata
        ? "Canone pro-rata, verificare il periodo"
        : `Canone ${fmtEur(contract.feeAmount || 0)} pronto per la fatturazione`,
    };
  }

  const bwRows = (contract.copyRows || []).filter(
    (r: any) => r.counter_type === "bw" || r.counter_type === "mono",
  );
  const colorRows = (contract.copyRows || []).filter(
    (r: any) => r.counter_type === "color",
  );

  const buildCopyCell = (rows: any[], excess: number, totalDelta: number, cost: number): SemaforoCell => {
    if (rows.length === 0) {
      return cellNA("—", "Nessuna lettura per questo conteggio nel periodo");
    }
    const isEstimated = rows.some((r: any) => r.is_estimated);
    if (isEstimated) {
      return {
        status: "estimated",
        amount: cost,
        label: `${totalDelta.toLocaleString("it-IT")} (stim.)`,
        tooltip: `Letture stimate: ${totalDelta.toLocaleString("it-IT")} copie · eccedenti ${excess.toLocaleString("it-IT")}`,
      };
    }
    return {
      status: "ok",
      amount: cost,
      label: totalDelta.toLocaleString("it-IT"),
      tooltip: `Copie prodotte: ${totalDelta.toLocaleString("it-IT")} · eccedenti ${excess.toLocaleString("it-IT")} · ${fmtEur(cost)}`,
    };
  };

  let bw = buildCopyCell(
    bwRows,
    contract.excessBw || 0,
    contract.totalDeltaBw || 0,
    contract.excessCostBw || 0,
  );
  let color = buildCopyCell(
    colorRows,
    contract.excessColor || 0,
    contract.totalDeltaColor || 0,
    contract.excessCostColor || 0,
  );

  // If any machine in the contract has missing readings, force the relevant
  // counter cell to "missing" with explicit details (matricola + periodo).
  const missBw = missingByKind("bw");
  const missColor = missingByKind("color");
  if (missBw.length) {
    bw = {
      status: "missing",
      amount: 0,
      label: `Letture mancanti (${missBw.length})`,
      tooltip: `Mancano letture B/N per: ${missBw.map((m) => m.serial).join(", ")}`,
      missingDetails: missBw,
    };
  }
  if (missColor.length) {
    color = {
      status: "missing",
      amount: 0,
      label: `Letture mancanti (${missColor.length})`,
      tooltip: `Mancano letture Colore per: ${missColor.map((m) => m.serial).join(", ")}`,
      missingDetails: missColor,
    };
  }

  // ===== ECCEDENZE TOTALI =====
  const totalExcess = (contract.excessBw || 0) + (contract.excessColor || 0);
  let excess: SemaforoCell;
  if (totalExcess === 0) {
    excess = cellNA("—", "Nessuna eccedenza nel periodo");
  } else if (totalExcess > (contract.thresholdBw || 0) + (contract.thresholdColor || 0)) {
    excess = {
      status: "warning",
      amount: contract.totalExcessCost || 0,
      label: `${totalExcess.toLocaleString("it-IT")} ⚠`,
      tooltip: `Eccedenza elevata (oltre la soglia totale inclusa): ${fmtEur(contract.totalExcessCost || 0)}`,
    };
  } else {
    excess = {
      status: "ok",
      amount: contract.totalExcessCost || 0,
      label: fmtEur(contract.totalExcessCost || 0),
      tooltip: `Eccedenza totale: ${totalExcess.toLocaleString("it-IT")} copie`,
    };
  }

  const cells = [canone, bw, color, excess];
  const hasMissing = cells.some((c) => c.status === "missing");
  const hasEstimates = cells.some((c) => c.status === "estimated");
  const hasWarning = cells.some((c) => c.status === "warning");
  const hasInconsistent = validation?.status === "mismatch";
  const hasMissingReadings = validation?.status === "missing_readings" || missingMachines.length > 0;
  const total =
    (isFinanced ? 0 : canone.amount) +
    bw.amount +
    color.amount;

  let overall: SemaforoStatus = "ok";
  if (hasMissingReadings) overall = "missing";
  else if (hasInconsistent) overall = isFinanced ? "warning" : "inconsistent";
  else if (hasMissing) overall = "missing";
  else if (hasWarning) overall = "warning";
  else if (hasEstimates) overall = "estimated";
  if (total <= 0 && !hasMissing) overall = "missing";

  return {
    canone,
    bw,
    color,
    excess,
    overall,
    total,
    // Per i contratti finanziati il canone è coperto dalla rata bancaria:
    // un mismatch puro tra letture e copie_billing_rows non deve impedire la
    // fatturazione delle eccedenze, che resta segnalata visivamente.
    isReady:
      // Override manuale: l'utente ha fornito una motivazione per fatturare
      // nonostante letture mancanti / discordanze. È sufficiente avere l'override:
      // anche con total=0 (es. solo canone su finanziato, o nessuna copia rilevata)
      // l'utente può procedere con la fatturazione.
      !!override ||
      (!hasMissing &&
        !hasMissingReadings &&
        total > 0 &&
        (!hasInconsistent || isFinanced)),
    hasEstimates,
    hasMissing,
    hasInconsistent,
    isOverridden: !!override,
    overrideReason: override?.reason,
  };
}

export const SEMAFORO_COLOR_CLASSES: Record<SemaforoStatus, string> = {
  ok: "bg-emerald-500",
  estimated: "bg-amber-500",
  warning: "bg-orange-500",
  missing: "bg-red-500",
  inconsistent: "bg-rose-600",
  "n/a": "bg-muted-foreground/30",
};

export const SEMAFORO_BADGE_CLASSES: Record<SemaforoStatus, string> = {
  ok: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800",
  estimated: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800",
  warning: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-300 dark:border-orange-800",
  missing: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-800",
  inconsistent: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800",
  "n/a": "bg-muted text-muted-foreground border-muted",
};

export const SEMAFORO_LABEL: Record<SemaforoStatus, string> = {
  ok: "Pronto",
  estimated: "Stimato",
  warning: "Attenzione",
  missing: "Mancante",
  inconsistent: "Incoerente",
  "n/a": "N/D",
};
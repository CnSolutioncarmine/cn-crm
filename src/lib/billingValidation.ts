/**
 * Pure validation logic for /fatturazione/genera.
 * Compares copy_billing_rows / counter groups against actual meter readings,
 * and detects mismatches, missing readings, and excess for financed contracts.
 * No I/O: receives already-fetched data so it can be unit-tested.
 */

export type CopyRowValidationStatus =
  | "ok"
  | "estimated"
  | "mismatch"
  | "missing_readings";

export interface CopyRowValidationInput {
  /** copy_billing_rows row */
  row: {
    id: string;
    counter_type: string;
    copies_produced: number | null;
    copies_included: number | null;
    copies_excess: number | null;
    is_estimated: boolean | null;
    price_per_copy: number | null;
  };
  /** Per-machine reading deltas (already net of test copies) */
  machineDeltas: Array<{
    serialNumber: string;
    delta: number;
    hasReadings: boolean;
  }>;
  /** Tolerance in copies before flagging a mismatch */
  tolerance?: number;
}

export interface CopyRowValidation {
  rowId: string;
  counterType: string;
  status: CopyRowValidationStatus;
  expectedCopies: number;
  actualCopies: number;
  expectedExcess: number;
  actualExcess: number;
  missingSerials: string[];
  messages: string[];
}

export function validateCopyRow({
  row,
  machineDeltas,
  tolerance = 5,
}: CopyRowValidationInput): CopyRowValidation {
  const messages: string[] = [];
  const missingSerials = machineDeltas.filter((m) => !m.hasReadings).map((m) => m.serialNumber);
  const expectedCopies = machineDeltas.filter((m) => m.hasReadings).reduce((s, m) => s + Math.max(0, m.delta), 0);
  const actualCopies = row.copies_produced ?? 0;
  const included = row.copies_included ?? 0;
  const expectedExcess = Math.max(0, expectedCopies - included);
  const actualExcess = row.copies_excess ?? 0;

  let status: CopyRowValidationStatus = "ok";

  if (row.is_estimated) {
    status = "estimated";
    messages.push("Riga marcata come stimata.");
  }

  if (missingSerials.length > 0) {
    status = "missing_readings";
    messages.push(`Mancano letture per ${missingSerials.length} matricola/e: ${missingSerials.join(", ")}`);
  } else if (status === "ok" && Math.abs(expectedCopies - actualCopies) > tolerance) {
    status = "mismatch";
    messages.push(
      `Copie da DB ${actualCopies.toLocaleString("it-IT")} ≠ calcolo da letture ${expectedCopies.toLocaleString("it-IT")} (Δ ${(actualCopies - expectedCopies).toLocaleString("it-IT")})`,
    );
  } else if (status === "ok" && Math.abs(expectedExcess - actualExcess) > tolerance) {
    status = "mismatch";
    messages.push(
      `Eccedenza da DB ${actualExcess.toLocaleString("it-IT")} ≠ attesa ${expectedExcess.toLocaleString("it-IT")}`,
    );
  }

  return {
    rowId: row.id,
    counterType: row.counter_type,
    status,
    expectedCopies,
    actualCopies,
    expectedExcess,
    actualExcess,
    missingSerials,
    messages,
  };
}

export interface ContractValidationInput {
  contract: {
    id: string;
    contract_type: string;
    isFinanced?: boolean;
    copyRows?: any[];
    thresholdBw?: number;
    thresholdColor?: number;
    extra_copy_cost_bw?: number | null;
    extra_copy_cost_color?: number | null;
  };
  /** validations precomputed (one per copyRow) */
  rowValidations: CopyRowValidation[];
  /** Optional: when no copy_billing_rows exist (financed case), totals from raw readings */
  financedAggregate?: {
    totalDeltaBw: number;
    totalDeltaColor: number;
    missingBw: string[];
    missingColor: string[];
  };
}

export interface ContractValidation {
  contractId: string;
  status: "ok" | "estimated" | "mismatch" | "missing_readings";
  rowValidations: CopyRowValidation[];
  /** Computed only for financed contracts without explicit copy rows */
  computedExcessBw?: number;
  computedExcessColor?: number;
  computedExcessCostBw?: number;
  computedExcessCostColor?: number;
  messages: string[];
}

export function aggregateContractValidation({
  contract,
  rowValidations,
  financedAggregate,
}: ContractValidationInput): ContractValidation {
  const messages: string[] = [];
  let status: ContractValidation["status"] = "ok";
  for (const v of rowValidations) {
    if (v.status === "missing_readings") status = "missing_readings";
    else if (v.status === "mismatch" && status === "ok") status = "mismatch";
    else if (v.status === "estimated" && status === "ok") status = "estimated";
    if (v.messages.length) messages.push(...v.messages);
  }

  let computedExcessBw: number | undefined;
  let computedExcessColor: number | undefined;
  let computedExcessCostBw: number | undefined;
  let computedExcessCostColor: number | undefined;

  if (contract.isFinanced && financedAggregate) {
    const incBw = contract.thresholdBw ?? 0;
    const incColor = contract.thresholdColor ?? 0;
    computedExcessBw = Math.max(0, financedAggregate.totalDeltaBw - incBw);
    computedExcessColor = Math.max(0, financedAggregate.totalDeltaColor - incColor);
    computedExcessCostBw = computedExcessBw * (contract.extra_copy_cost_bw ?? 0);
    computedExcessCostColor = computedExcessColor * (contract.extra_copy_cost_color ?? 0);

    if (financedAggregate.missingBw.length || financedAggregate.missingColor.length) {
      status = "missing_readings";
      const all = [...financedAggregate.missingBw, ...financedAggregate.missingColor];
      messages.push(`Contratto finanziato: letture mancanti per ${[...new Set(all)].join(", ")}`);
    } else if (computedExcessBw > 0 || computedExcessColor > 0) {
      messages.push(
        `Contratto finanziato: eccedenze rilevate (B/N ${computedExcessBw}, Colore ${computedExcessColor})`,
      );
      if (status === "ok") status = "estimated";
    }
  }

  return {
    contractId: contract.id,
    status,
    rowValidations,
    computedExcessBw,
    computedExcessColor,
    computedExcessCostBw,
    computedExcessCostColor,
    messages,
  };
}
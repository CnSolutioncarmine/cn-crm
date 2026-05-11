import { describe, it, expect } from "vitest";
import { validateCopyRow, aggregateContractValidation } from "@/lib/billingValidation";

const baseRow = {
  id: "r1",
  counter_type: "bw",
  copies_produced: 1000,
  copies_included: 800,
  copies_excess: 200,
  is_estimated: false,
  price_per_copy: 0.01,
};

describe("validateCopyRow", () => {
  it("returns ok when DB matches readings", () => {
    const r = validateCopyRow({
      row: baseRow,
      machineDeltas: [{ serialNumber: "A", delta: 1000, hasReadings: true }],
    });
    expect(r.status).toBe("ok");
    expect(r.expectedExcess).toBe(200);
  });

  it("flags missing_readings when any machine has no readings", () => {
    const r = validateCopyRow({
      row: baseRow,
      machineDeltas: [
        { serialNumber: "A", delta: 600, hasReadings: true },
        { serialNumber: "B", delta: 0, hasReadings: false },
      ],
    });
    expect(r.status).toBe("missing_readings");
    expect(r.missingSerials).toEqual(["B"]);
  });

  it("flags mismatch when DB differs from readings beyond tolerance", () => {
    const r = validateCopyRow({
      row: { ...baseRow, copies_produced: 500 },
      machineDeltas: [{ serialNumber: "A", delta: 1000, hasReadings: true }],
    });
    expect(r.status).toBe("mismatch");
  });

  it("respects estimated flag", () => {
    const r = validateCopyRow({
      row: { ...baseRow, is_estimated: true },
      machineDeltas: [{ serialNumber: "A", delta: 1000, hasReadings: true }],
    });
    expect(r.status).toBe("estimated");
  });
});

describe("aggregateContractValidation - financed", () => {
  it("computes excess for financed contracts without copy rows", () => {
    const v = aggregateContractValidation({
      contract: {
        id: "c1",
        contract_type: "noleggio_finanziato",
        isFinanced: true,
        copyRows: [],
        thresholdBw: 5000,
        thresholdColor: 0,
        extra_copy_cost_bw: 0.01,
        extra_copy_cost_color: 0.05,
      },
      rowValidations: [],
      financedAggregate: { totalDeltaBw: 6000, totalDeltaColor: 0, missingBw: [], missingColor: [] },
    });
    expect(v.computedExcessBw).toBe(1000);
    expect(v.computedExcessCostBw).toBeCloseTo(10);
    expect(v.status).toBe("estimated");
  });

  it("flags missing readings for financed contract", () => {
    const v = aggregateContractValidation({
      contract: { id: "c1", contract_type: "noleggio_finanziato", isFinanced: true, copyRows: [], thresholdBw: 0 },
      rowValidations: [],
      financedAggregate: { totalDeltaBw: 0, totalDeltaColor: 0, missingBw: ["X"], missingColor: [] },
    });
    expect(v.status).toBe("missing_readings");
  });
});
import { describe, it, expect } from "vitest";
import { computeContractSemaforo } from "@/lib/billingSemaforo";

describe("computeContractSemaforo", () => {
  it("blocks isReady when validation says mismatch", () => {
    const s = computeContractSemaforo({
      isFinanced: false,
      feeAmount: 100,
      feeRows: [{ id: "f1" }],
      copyRows: [{ counter_type: "bw" }],
      excessBw: 0, excessColor: 0,
      excessCostBw: 0, excessCostColor: 0,
      totalDeltaBw: 1000, totalDeltaColor: 0,
      thresholdBw: 800, thresholdColor: 0,
      _validation: { status: "mismatch", messages: ["x"] },
    });
    expect(s.overall).toBe("inconsistent");
    expect(s.isReady).toBe(false);
  });

  it("blocks isReady on missing_readings", () => {
    const s = computeContractSemaforo({
      isFinanced: false, feeAmount: 100, feeRows: [{}], copyRows: [{ counter_type: "bw" }],
      excessBw: 0, excessColor: 0, excessCostBw: 0, excessCostColor: 0,
      totalDeltaBw: 0, totalDeltaColor: 0, thresholdBw: 0, thresholdColor: 0,
      _validation: { status: "missing_readings", messages: ["m"] },
    });
    expect(s.overall).toBe("missing");
    expect(s.isReady).toBe(false);
  });

  it("allows estimated rows to be ready", () => {
    const s = computeContractSemaforo({
      isFinanced: false, feeAmount: 100, feeRows: [{}],
      copyRows: [{ counter_type: "bw", is_estimated: true }],
      excessBw: 100, excessColor: 0, excessCostBw: 1, excessCostColor: 0,
      totalDeltaBw: 900, totalDeltaColor: 0, thresholdBw: 800, thresholdColor: 0,
    });
    expect(s.isReady).toBe(true);
    expect(s.hasEstimates).toBe(true);
  });

  it("forces missing when at least one machine in the MIF has no readings", () => {
    const s = computeContractSemaforo({
      isFinanced: false,
      feeAmount: 100,
      feeRows: [{}],
      copyRows: [{ counter_type: "bw" }],
      excessBw: 0, excessColor: 0, excessCostBw: 0, excessCostColor: 0,
      totalDeltaBw: 1000, totalDeltaColor: 0,
      thresholdBw: 800, thresholdColor: 0,
      _missingMachines: [
        { counterType: "bw", serialNumber: "ABC123", periodFrom: "2026-03-01", periodTo: "2026-03-31" },
      ],
    });
    expect(s.overall).toBe("missing");
    expect(s.isReady).toBe(false);
    expect(s.bw.status).toBe("missing");
    expect(s.bw.missingDetails?.[0].serial).toBe("ABC123");
  });
});
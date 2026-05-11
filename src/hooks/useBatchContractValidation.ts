import { useQuery } from "@tanstack/react-query";
import { fetchMachineDetailsForGroup, MachineReadingDetail } from "@/lib/meterReadingsForGroup";
import { aggregateContractValidation, validateCopyRow, ContractValidation } from "@/lib/billingValidation";
import { supabase } from "@/integrations/supabase/client";

export interface ContractValidationDetail extends ContractValidation {
  machinesByCounter: Record<string, MachineReadingDetail[]>;
  missingMachines: Array<{
    counterGroupId: string;
    counterType: "bw" | "color";
    serialNumber: string;
    brand: string;
    model: string;
    periodFrom: string;
    periodTo: string;
  }>;
}

const CONCURRENCY = 6;

async function runWithConcurrency<T, R>(items: T[], worker: (it: T) => Promise<R>, n = CONCURRENCY) {
  const out: R[] = new Array(items.length);
  let idx = 0;
  async function pump() {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, pump));
  return out;
}

async function validateOne(
  contract: any,
  periodFrom: string,
  periodTo: string,
): Promise<ContractValidationDetail> {
  const machinesByCounter: Record<string, MachineReadingDetail[]> = {};
  const missingMachines: ContractValidationDetail["missingMachines"] = [];
  const rowValidations: ReturnType<typeof validateCopyRow>[] = [];

  // Process explicit copy_billing_rows
  for (const row of contract.copyRows || []) {
    if (!row.counter_group_id) continue;
    const kind: "bw" | "color" =
      row.counter_type === "bw" || row.counter_type === "mono" ? "bw" : "color";
    const machines = await fetchMachineDetailsForGroup(
      row.counter_group_id,
      row.period_from,
      row.period_to,
      kind,
    );
    machinesByCounter[`${row.counter_group_id}:${kind}`] = machines;
    for (const m of machines) {
      if (!m.hasReadings) {
        missingMachines.push({
          counterGroupId: row.counter_group_id,
          counterType: kind,
          serialNumber: m.serialNumber,
          brand: m.brand,
          model: m.model,
          periodFrom: row.period_from,
          periodTo: row.period_to,
        });
      }
    }
    rowValidations.push(
      validateCopyRow({
        row,
        machineDeltas: machines.map((m) => ({
          serialNumber: m.serialNumber,
          delta: m.copiesProduced,
          hasReadings: m.hasReadings,
        })),
      }),
    );
  }

  // Fallback: contracts WITHOUT copyRows but with active counter groups in period
  // (covers both financed and standard contracts where readings haven't been
  // turned into copy_billing_rows yet but MIF macchines exist).
  let financedAggregate;
  if (!contract.copyRows || contract.copyRows.length === 0) {
    const { data: groups } = await supabase
      .from("copy_counter_groups")
      .select("id, counter_type")
      .eq("contract_id", contract.id);

    let totalDeltaBw = 0;
    let totalDeltaColor = 0;
    const missingBw: string[] = [];
    const missingColor: string[] = [];

    for (const g of groups || []) {
      const kind: "bw" | "color" = g.counter_type === "color" ? "color" : "bw";
      const machines = await fetchMachineDetailsForGroup(g.id, periodFrom, periodTo, kind);
      machinesByCounter[`${g.id}:${kind}`] = machines;
      for (const m of machines) {
        if (!m.hasReadings) {
          (kind === "bw" ? missingBw : missingColor).push(m.serialNumber);
          missingMachines.push({
            counterGroupId: g.id,
            counterType: kind,
            serialNumber: m.serialNumber,
            brand: m.brand,
            model: m.model,
            periodFrom,
            periodTo,
          });
        } else if (kind === "bw") totalDeltaBw += m.copiesProduced;
        else totalDeltaColor += m.copiesProduced;
      }
    }

    if (contract.isFinanced) {
      financedAggregate = { totalDeltaBw, totalDeltaColor, missingBw, missingColor };
    }
  }

  const validation = aggregateContractValidation({
    contract,
    rowValidations,
    financedAggregate,
  });

  // Promote to missing_readings if any standalone missing machines were found
  // (case where contract has no copyRows yet but MIFs are missing readings).
  let finalStatus = validation.status;
  if (missingMachines.length && finalStatus === "ok") {
    finalStatus = "missing_readings";
  }

  return { ...validation, status: finalStatus, machinesByCounter, missingMachines };
}

/**
 * Validates ALL contracts shown on the genera-fatture page in one query
 * so the traffic-light pills correctly reflect missing readings per machine
 * even before opening the debug drawer.
 */
export function useBatchContractValidation(
  contracts: any[],
  periodFrom: string,
  periodTo: string,
) {
  const signature = contracts
    .map((c) => {
      const copyRows = (c.copyRows || [])
        .map((r: any) => `${r.id}:${r.updated_at}:${r.copies_produced}:${r.copies_excess}`)
        .sort()
        .join("|");
      return `${c.id}:${copyRows}`;
    })
    .sort()
    .join(",");
  return useQuery({
    queryKey: ["batch-contract-validation", signature, periodFrom, periodTo],
    enabled: contracts.length > 0,
    staleTime: 0,
    queryFn: async () => {
      const results = await runWithConcurrency(contracts, (c) =>
        validateOne(c, periodFrom, periodTo),
      );
      const map = new Map<string, ContractValidationDetail>();
      results.forEach((r, i) => map.set(contracts[i].id, r));
      return map;
    },
  });
}
import { useQuery } from "@tanstack/react-query";
import { fetchMachineDetailsForGroup, MachineReadingDetail } from "@/lib/meterReadingsForGroup";
import {
  aggregateContractValidation,
  ContractValidation,
  validateCopyRow,
} from "@/lib/billingValidation";
import { supabase } from "@/integrations/supabase/client";

export interface ContractValidationDetail extends ContractValidation {
  machinesByCounter: Record<string, MachineReadingDetail[]>;
}

/**
 * Validates a single contract against actual meter readings.
 * Used by BillingDebugDrawer and to mark rows as inconsistent/missing.
 */
export function useContractBillingValidation(
  contract: any | null | undefined,
  periodFrom: string,
  periodTo: string,
) {
  return useQuery({
    queryKey: [
      "contract-billing-validation",
      contract?.id,
      periodFrom,
      periodTo,
      contract?.copyRows?.length,
      contract?._financedNeedsCheck,
    ],
    enabled: !!contract,
    queryFn: async (): Promise<ContractValidationDetail> => {
      if (!contract) throw new Error("no contract");
      const machinesByCounter: Record<string, MachineReadingDetail[]> = {};
      const rowValidations = [] as ReturnType<typeof validateCopyRow>[];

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

      // Financed contract without copy rows → fall back to counter groups directly.
      let financedAggregate;
      if (contract.isFinanced && (!contract.copyRows || contract.copyRows.length === 0)) {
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
              if (kind === "bw") missingBw.push(m.serialNumber);
              else missingColor.push(m.serialNumber);
            } else if (kind === "bw") totalDeltaBw += m.copiesProduced;
            else totalDeltaColor += m.copiesProduced;
          }
        }

        financedAggregate = { totalDeltaBw, totalDeltaColor, missingBw, missingColor };
      }

      const validation = aggregateContractValidation({
        contract,
        rowValidations,
        financedAggregate,
      });

      return { ...validation, machinesByCounter };
    },
  });
}
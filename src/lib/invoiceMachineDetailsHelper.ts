import { supabase } from "@/integrations/supabase/client";

export interface MachineDetail {
  serialNumber: string;
  brand: string;
  model: string;
  copiesProduced: number;
  startReading: number | null;
  endReading: number | null;
}

export interface CopiesSummary {
  totalProduced: number;
  included: number;
  excess: number;
  proRataNote?: string;
}

/**
 * Fetches machine details for an invoice line that has no metadata.
 * Replicates the same logic used in GenerateInvoicesDialog.fetchMachineDetailsForGroup.
 */
export async function fetchMachineDetailsForLine(
  contractId: string,
  periodStart: string,
  periodEnd: string,
  counterType: "bw" | "color"
): Promise<MachineDetail[]> {
  try {
    // Find counter groups for this contract and counter type
    const { data: counterGroups } = await supabase
      .from("copy_counter_groups")
      .select("id")
      .eq("contract_id", contractId)
      .eq("counter_type", counterType);

    if (!counterGroups || counterGroups.length === 0) return [];

    const allDetails: MachineDetail[] = [];

    for (const group of counterGroups) {
      const details = await fetchMachineDetailsForGroup(
        group.id,
        periodStart,
        periodEnd,
        counterType
      );
      allDetails.push(...details);
    }

    return allDetails;
  } catch (err) {
    console.error("Error fetching machine details fallback:", err);
    return [];
  }
}

async function fetchMachineDetailsForGroup(
  counterGroupId: string,
  periodFrom: string,
  periodTo: string,
  counterType: string
): Promise<MachineDetail[]> {
  const { data: groupMachines } = await supabase
    .from("counter_group_machines")
    .select(`
      contract_machine_id,
      contract_machines:contract_machine_id(
        id,
        machine:machine_id(id, serial_number, brand, model)
      )
    `)
    .eq("counter_group_id", counterGroupId);

  if (!groupMachines || groupMachines.length === 0) return [];

  const details: MachineDetail[] = [];

  for (const gm of groupMachines) {
    const cm = gm.contract_machines as any;
    const machine = cm?.machine;
    if (!machine) continue;

    const { data: readings } = await supabase
      .from("meter_readings")
      .select("counter_bw, counter_color, reading_date, test_copies_bw, test_copies_color")
      .eq("machine_id", machine.id)
      .gte("reading_date", periodFrom)
      .lte("reading_date", periodTo)
      .order("reading_date", { ascending: true });

    const { data: prevReadings } = await supabase
      .from("meter_readings")
      .select("counter_bw, counter_color")
      .eq("machine_id", machine.id)
      .lt("reading_date", periodFrom)
      .order("reading_date", { ascending: false })
      .limit(1);

    let startReading: number | null = null;
    let endReading: number | null = null;
    let copiesProduced = 0;

    if (readings && readings.length >= 1) {
      const firstInPeriod = readings[0];
      const lastInPeriod = readings[readings.length - 1];
      endReading = counterType === "bw" ? lastInPeriod.counter_bw : (lastInPeriod.counter_color || 0);

      if (prevReadings && prevReadings.length > 0) {
        startReading = counterType === "bw" ? prevReadings[0].counter_bw : (prevReadings[0].counter_color || 0);
      } else {
        startReading = counterType === "bw" ? firstInPeriod.counter_bw : (firstInPeriod.counter_color || 0);
      }

      if (readings.length >= 2) {
        copiesProduced = counterType === "bw"
          ? (lastInPeriod.counter_bw - firstInPeriod.counter_bw)
          : ((lastInPeriod.counter_color || 0) - (firstInPeriod.counter_color || 0));
      } else if (prevReadings && prevReadings.length > 0) {
        copiesProduced = counterType === "bw"
          ? (firstInPeriod.counter_bw - prevReadings[0].counter_bw)
          : ((firstInPeriod.counter_color || 0) - (prevReadings[0].counter_color || 0));
      }

      // Subtract test copies from all readings in period
      let totalTestCopies = 0;
      for (const r of readings) {
        totalTestCopies += counterType === "bw"
          ? ((r as any).test_copies_bw || 0)
          : ((r as any).test_copies_color || 0);
      }
      copiesProduced = copiesProduced - totalTestCopies;
    }

    details.push({
      serialNumber: machine.serial_number || "N/D",
      brand: machine.brand || "",
      model: machine.model || "",
      copiesProduced: Math.max(0, copiesProduced),
      startReading,
      endReading,
    });
  }

  return details;
}

import { supabase } from "@/integrations/supabase/client";

export interface MachineReadingDetail {
  machineId: string;
  serialNumber: string;
  brand: string;
  model: string;
  startReading: number | null;
  endReading: number | null;
  copiesProduced: number;
  testCopies: number;
  hasReadings: boolean;
}

/**
 * Fetches per-machine reading details for a counter group in a period.
 * Shared between the genera-fattura preview (machine details for PDF) and
 * the new debug drawer / validation logic.
 */
export async function fetchMachineDetailsForGroup(
  counterGroupId: string,
  periodFrom: string,
  periodTo: string,
  counterType: "bw" | "color",
): Promise<MachineReadingDetail[]> {
  const { data: groupMachines } = await supabase
    .from("counter_group_machines")
    .select(
      `contract_machine_id, contract_machines:contract_machine_id(id, machine:machine_id(id, serial_number, brand, model))`,
    )
    .eq("counter_group_id", counterGroupId);
  if (!groupMachines?.length) return [];

  const out: MachineReadingDetail[] = [];

  for (const gm of groupMachines) {
    const machine = (gm.contract_machines as any)?.machine;
    if (!machine) continue;

    const { data: readings } = await supabase
      .from("meter_readings")
      .select("id, counter_bw, counter_color, reading_date, reading_at, created_at, test_copies_bw, test_copies_color")
      .eq("machine_id", machine.id)
      .gte("reading_date", periodFrom)
      .lte("reading_date", periodTo)
      .order("reading_date", { ascending: true })
      .order("reading_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    const { data: prev } = await supabase
      .from("meter_readings")
      .select("id, counter_bw, counter_color, reading_at, created_at")
      .eq("machine_id", machine.id)
      .lt("reading_date", periodFrom)
      .order("reading_date", { ascending: false })
      .order("reading_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1);

    let start: number | null = null;
    let end: number | null = null;
    let copies = 0;
    let testCopies = 0;
    let hasReadings = false;

    if (readings?.length) {
      hasReadings = true;
      const first = readings[0];
      const last = readings[readings.length - 1];
      end = counterType === "bw" ? last.counter_bw : last.counter_color || 0;
      start = prev?.length
        ? counterType === "bw"
          ? prev[0].counter_bw
          : prev[0].counter_color || 0
        : counterType === "bw"
          ? first.counter_bw
          : first.counter_color || 0;
      if (readings.length >= 2) {
        copies =
          counterType === "bw"
            ? last.counter_bw - first.counter_bw
            : (last.counter_color || 0) - (first.counter_color || 0);
      } else if (prev?.length) {
        copies =
          counterType === "bw"
            ? first.counter_bw - prev[0].counter_bw
            : (first.counter_color || 0) - (prev[0].counter_color || 0);
      }
      for (const r of readings) {
        testCopies += counterType === "bw" ? (r as any).test_copies_bw || 0 : (r as any).test_copies_color || 0;
      }
      copies = Math.max(0, copies - testCopies);
    }

    out.push({
      machineId: machine.id,
      serialNumber: machine.serial_number || "N/D",
      brand: machine.brand || "",
      model: machine.model || "",
      startReading: start,
      endReading: end,
      copiesProduced: copies,
      testCopies,
      hasReadings,
    });
  }

  return out;
}
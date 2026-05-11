import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { a4ToBilled, normalizeFormat } from "@/lib/pageFormatConversion";

export interface MissingReadingInfo {
  machineId: string;
  serialNumber: string;
  periodFrom: string;
  periodTo: string;
}

/**
 * Calculate copies produced for a given counter group and period,
 * also returning info about machines with missing readings.
 */
export async function calculateCopiesWithValidation(
  counterGroupId: string,
  counterType: 'bw' | 'color',
  periodFrom: string,
  periodTo: string
): Promise<{ copiesProduced: number; missingReadings: MissingReadingInfo[] }> {
  // 0. Fetch group page_format (a4 default — A5 doubles billed copies)
  const { data: groupRow } = await supabase
    .from('copy_counter_groups')
    .select('page_format')
    .eq('id', counterGroupId)
    .maybeSingle();
  const pageFormat = normalizeFormat((groupRow as any)?.page_format);

  // 1. Get machine_ids from counter_group_machines -> contract_machines
  const { data: groupMachines, error: gmError } = await supabase
    .from('counter_group_machines')
    .select('contract_machine:contract_machines(machine_id)')
    .eq('counter_group_id', counterGroupId);

  if (gmError) throw gmError;
  if (!groupMachines || groupMachines.length === 0) return { copiesProduced: 0, missingReadings: [] };

  const machineIds = groupMachines
    .map((gm: any) => gm.contract_machine?.machine_id)
    .filter(Boolean) as string[];

  if (machineIds.length === 0) return { copiesProduced: 0, missingReadings: [] };

  // Batch-fetch serial numbers + in-period readings + previous reading in parallel
  const [machinesRes, inPeriodRes, prevRes] = await Promise.all([
    supabase.from('machines').select('id, serial_number').in('id', machineIds),
    supabase
      .from('meter_readings')
      .select('id, machine_id, counter_bw, counter_color, reading_date, reading_at, created_at, test_copies_bw, test_copies_color')
      .in('machine_id', machineIds)
      .gte('reading_date', periodFrom)
      .lte('reading_date', periodTo)
      .order('reading_date', { ascending: true })
      .order('reading_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('meter_readings')
      .select('id, machine_id, counter_bw, counter_color, reading_date, reading_at, created_at')
      .in('machine_id', machineIds)
      .lt('reading_date', periodFrom)
      .order('reading_date', { ascending: false })
      .order('reading_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false }),
  ]);

  const machineMap = new Map((machinesRes.data || []).map((m) => [m.id, m.serial_number || 'N/D']));

  // Group in-period readings per machine (already date-asc)
  const inPeriodByMachine = new Map<string, any[]>();
  for (const r of inPeriodRes.data || []) {
    const arr = inPeriodByMachine.get(r.machine_id) || [];
    arr.push(r);
    inPeriodByMachine.set(r.machine_id, arr);
  }

  // Latest "previous" reading per machine (already date-desc → first wins)
  const prevByMachine = new Map<string, any>();
  for (const r of prevRes.data || []) {
    if (!prevByMachine.has(r.machine_id)) prevByMachine.set(r.machine_id, r);
  }

  let totalCopies = 0;
  const missingReadings: MissingReadingInfo[] = [];

  for (const machineId of machineIds) {
    const readings = inPeriodByMachine.get(machineId) || [];
    let firstReading: any = null;
    let lastReading: any = null;

    if (readings.length >= 2) {
      firstReading = readings[0];
      lastReading = readings[readings.length - 1];
    } else if (readings.length === 1) {
      const prev = prevByMachine.get(machineId);
      if (prev) {
        firstReading = prev;
        lastReading = readings[0];
      }
    }

    if (firstReading && lastReading && firstReading !== lastReading) {
      const delta =
        counterType === 'bw'
          ? (lastReading.counter_bw || 0) - (firstReading.counter_bw || 0)
          : (lastReading.counter_color || 0) - (firstReading.counter_color || 0);

      let totalTestCopies = 0;
      for (const r of readings) {
        totalTestCopies +=
          counterType === 'bw' ? (r.test_copies_bw || 0) : (r.test_copies_color || 0);
      }

      totalCopies += Math.max(0, delta - totalTestCopies);
    } else {
      missingReadings.push({
        machineId,
        serialNumber: machineMap.get(machineId) || 'N/D',
        periodFrom,
        periodTo,
      });
    }
  }

  // Convert raw A4 click delta to billed units (A5 = ×2)
  return { copiesProduced: a4ToBilled(totalCopies, pageFormat), missingReadings };
}

/**
 * Legacy function kept for backward compatibility.
 */
export async function calculateCopiesFromReadings(
  counterGroupId: string,
  counterType: 'bw' | 'color',
  periodFrom: string,
  periodTo: string
): Promise<number> {
  const result = await calculateCopiesWithValidation(counterGroupId, counterType, periodFrom, periodTo);
  return result.copiesProduced;
}

/**
 * Hook to recalculate copies_produced for all non-invoiced copy billing rows
 * of a contract, based on actual meter readings.
 * Returns missing readings info for UI display.
 */
export function useRecalculateCopyBillingRows() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (contractId: string) => {
      // Fetch non-invoiced rows
      const { data: rows, error: rowsError } = await supabase
        .from('copy_billing_rows')
        .select('*')
        .eq('contract_id', contractId)
        .neq('status', 'invoiced');

      if (rowsError) throw rowsError;
      if (!rows || rows.length === 0) {
        throw new Error('Nessuna riga non fatturata da aggiornare');
      }

      // Run all row recalculations in parallel — each row uses cached lookups internally
      const results = await Promise.all(
        rows
          .filter((row) => !!row.counter_group_id)
          .map(async (row) => {
            const { copiesProduced, missingReadings } = await calculateCopiesWithValidation(
              row.counter_group_id!,
              row.counter_type as 'bw' | 'color',
              row.period_from,
              row.period_to
            );

            const copiesExcess = Math.max(0, copiesProduced - (row.copies_included || 0));
            const totalAmount = copiesExcess * (row.price_per_copy || 0);

            // Build notes about missing readings
            let notes = row.notes || '';
            if (missingReadings.length > 0) {
              const missingNote = `⚠ Letture mancanti: ${missingReadings.map((m) => m.serialNumber).join(', ')}`;
              notes = notes.replace(/⚠ Letture mancanti:.*$/m, '').trim();
              notes = notes ? `${notes}\n${missingNote}` : missingNote;
            } else {
              notes = notes.replace(/⚠ Letture mancanti:.*$/m, '').trim();
            }

            const { error: updateError } = await supabase
              .from('copy_billing_rows')
              .update({
                copies_produced: copiesProduced,
                copies_excess: copiesExcess,
                total_amount: totalAmount,
                notes: notes || null,
                updated_at: new Date().toISOString(),
              })
              .eq('id', row.id);

            if (updateError) throw updateError;
            return { missingReadings };
          })
      );

      const updatedCount = results.length;
      const allMissingReadings: MissingReadingInfo[] = results.flatMap((r) => r.missingReadings);

      return { updatedCount, missingReadings: allMissingReadings };
    },
    onSuccess: (result, contractId) => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', contractId] });
      if (result.missingReadings.length > 0) {
        toast.warning(`${result.updatedCount} righe aggiornate, ma ${result.missingReadings.length} letture mancanti`);
      } else {
        toast.success(`${result.updatedCount} righe aggiornate con le letture contatore`);
      }
    },
    onError: (error: Error) => {
      toast.error(`Errore aggiornamento letture: ${error.message}`);
    },
  });
}

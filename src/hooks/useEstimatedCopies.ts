import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { differenceInDays } from "date-fns";
import { a4ToBilled, normalizeFormat } from "@/lib/pageFormatConversion";

/**
 * Calculate estimated copies for a single machine based on historical daily average.
 */
export async function calculateEstimatedCopiesForMachine(
  machineId: string,
  counterType: 'bw' | 'color',
  periodDays: number
): Promise<{ estimated: number; method: string }> {
  const counterField = counterType === 'bw' ? 'counter_bw' : 'counter_color';

  // Get last 2+ readings for this machine (any period)
  const { data: readings } = await supabase
    .from('meter_readings')
    .select(`reading_date, ${counterField}`)
    .eq('machine_id', machineId)
    .order('reading_date', { ascending: false })
    .limit(10);

  if (readings && readings.length >= 2) {
    const newest = readings[0];
    const oldest = readings[readings.length - 1];
    const newestVal = (newest as any)[counterField] || 0;
    const oldestVal = (oldest as any)[counterField] || 0;
    const days = differenceInDays(new Date(newest.reading_date), new Date(oldest.reading_date));

    if (days > 0 && newestVal > oldestVal) {
      const avgPerDay = (newestVal - oldestVal) / days;
      const estimated = Math.round(avgPerDay * periodDays);
      return {
        estimated,
        method: `Media storica: ${Math.round(avgPerDay)} copie/giorno su ${days} giorni`,
      };
    }
  }

  return { estimated: 0, method: 'nessun_dato' };
}

/**
 * Calculate estimated copies for an entire counter group for a given period.
 */
export async function calculateEstimatedCopiesForGroup(
  counterGroupId: string,
  counterType: 'bw' | 'color',
  periodFrom: string,
  periodTo: string,
  copiesIncluded: number
): Promise<{ estimatedTotal: number; method: string; machineEstimates: Array<{ machineId: string; serialNumber: string; estimated: number; method: string }> }> {
  // Fetch group page_format (a4 default)
  const { data: groupRow } = await supabase
    .from('copy_counter_groups')
    .select('page_format')
    .eq('id', counterGroupId)
    .maybeSingle();
  const pageFormat = normalizeFormat((groupRow as any)?.page_format);

  // Get machine_ids from counter group
  const { data: groupMachines } = await supabase
    .from('counter_group_machines')
    .select('contract_machine:contract_machines(machine_id)')
    .eq('counter_group_id', counterGroupId);

  if (!groupMachines || groupMachines.length === 0) {
    return { estimatedTotal: copiesIncluded, method: 'Fallback: copie incluse contratto', machineEstimates: [] };
  }

  const machineIds = groupMachines
    .map((gm: any) => gm.contract_machine?.machine_id)
    .filter(Boolean) as string[];

  if (machineIds.length === 0) {
    return { estimatedTotal: copiesIncluded, method: 'Fallback: copie incluse contratto', machineEstimates: [] };
  }

  // Get serial numbers
  const { data: machines } = await supabase
    .from('machines')
    .select('id, serial_number')
    .in('id', machineIds);

  const machineMap = new Map((machines || []).map(m => [m.id, m.serial_number || 'N/D']));
  const periodDays = Math.max(1, differenceInDays(new Date(periodTo), new Date(periodFrom)));

  let totalEstimated = 0;
  let methodUsed = '';
  const machineEstimates: Array<{ machineId: string; serialNumber: string; estimated: number; method: string }> = [];

  for (const machineId of machineIds) {
    const result = await calculateEstimatedCopiesForMachine(machineId, counterType, periodDays);
    machineEstimates.push({
      machineId,
      serialNumber: machineMap.get(machineId) || 'N/D',
      estimated: result.estimated,
      method: result.method,
    });
    totalEstimated += result.estimated;
    if (!methodUsed && result.method !== 'nessun_dato') {
      methodUsed = result.method;
    }
  }

  // Fallback if no machine had data
  if (totalEstimated === 0) {
    return {
      estimatedTotal: copiesIncluded,
      method: 'Fallback: copie incluse contratto',
      machineEstimates,
    };
  }

  return {
    estimatedTotal: a4ToBilled(totalEstimated, pageFormat),
    method: methodUsed || 'Media storica',
    machineEstimates,
  };
}

/**
 * Hook to generate estimated copies for all non-invoiced rows with copies = 0.
 */
export function useGenerateEstimatedCopies() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (contractId: string) => {
      // Fetch non-invoiced rows with copies = 0
      const { data: rows, error } = await supabase
        .from('copy_billing_rows')
        .select('*')
        .eq('contract_id', contractId)
        .neq('status', 'invoiced')
        .neq('status', 'cancelled')
        .eq('copies_produced', 0);

      if (error) throw error;
      if (!rows || rows.length === 0) {
        throw new Error('Nessuna riga con copie a 0 da stimare');
      }

      let updatedCount = 0;

      for (const row of rows) {
        if (!row.counter_group_id) continue;

        const { estimatedTotal, method } = await calculateEstimatedCopiesForGroup(
          row.counter_group_id,
          row.counter_type as 'bw' | 'color',
          row.period_from,
          row.period_to,
          row.copies_included || 0
        );

        if (estimatedTotal <= 0) continue;

        const copiesExcess = Math.max(0, estimatedTotal - (row.copies_included || 0));
        const totalAmount = copiesExcess * (row.price_per_copy || 0);

        // Build notes
        let notes = row.notes || '';
        notes = notes.replace(/📊 Copie presunte.*$/m, '').trim();
        const estimateNote = `📊 Copie presunte - ${method}`;
        notes = notes ? `${notes}\n${estimateNote}` : estimateNote;

        const { error: updateError } = await supabase
          .from('copy_billing_rows')
          .update({
            copies_produced: estimatedTotal,
            copies_excess: copiesExcess,
            total_amount: totalAmount,
            is_estimated: true,
            notes: notes || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', row.id);

        if (updateError) throw updateError;
        updatedCount++;
      }

      return { updatedCount };
    },
    onSuccess: (result, contractId) => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', contractId] });
      toast.success(`${result.updatedCount} righe aggiornate con copie presunte`);
    },
    onError: (error: Error) => {
      toast.error(`Errore generazione presunte: ${error.message}`);
    },
  });
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PopulateCountersParams {
  periodId: string;
  contractId: string;
  machineId: string;
  periodStart: string;
  periodEnd: string;
}

interface PopulateAllPeriodsParams {
  contractId: string;
  machineId: string;
}

/**
 * Hook to populate a single period's counters from the nearest MPS readings
 * - counter_start: nearest reading <= period_start
 * - counter_end: nearest reading <= period_end (only if period is in the past or current)
 */
export function usePopulatePeriodCounters() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      periodId,
      contractId,
      machineId,
      periodStart,
      periodEnd,
    }: PopulateCountersParams) => {
      // Find the nearest reading for period start (reading_date <= period_start)
      const { data: startReading, error: startError } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_date")
        .eq("machine_id", machineId)
        .lte("reading_date", periodStart)
        .order("reading_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (startError) throw startError;

      // Find the nearest reading for period end (reading_date <= period_end)
      const { data: endReading, error: endError } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_date")
        .eq("machine_id", machineId)
        .lte("reading_date", periodEnd)
        .order("reading_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (endError) throw endError;

      // Prepare update data
      const updateData: Record<string, number | null> = {};
      
      if (startReading) {
        updateData.counter_start_bw = startReading.counter_bw;
        updateData.counter_start_color = startReading.counter_color || 0;
      }

      // Only set end counters if we have a reading after the start reading
      if (endReading && startReading && endReading.reading_date !== startReading.reading_date) {
        updateData.counter_end_bw = endReading.counter_bw;
        updateData.counter_end_color = endReading.counter_color || 0;
      } else if (endReading && !startReading) {
        // If no start reading but we have end, only set end
        updateData.counter_end_bw = endReading.counter_bw;
        updateData.counter_end_color = endReading.counter_color || 0;
      }

      if (Object.keys(updateData).length === 0) {
        throw new Error("Nessuna lettura MPS trovata per questo periodo");
      }

      // Update the period
      const { error: updateError } = await supabase
        .from("copy_billing_periods")
        .update(updateData)
        .eq("id", periodId);

      if (updateError) throw updateError;

      return { 
        periodId, 
        contractId,
        startReading: startReading?.reading_date,
        endReading: endReading?.reading_date,
        countersUpdated: Object.keys(updateData),
      };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.contractId] });
      toast.success("Contatori aggiornati da letture MPS");
    },
    onError: (error: Error) => {
      console.error("Error populating counters:", error);
      toast.error(error.message || "Errore nell'aggiornamento contatori");
    },
  });
}

/**
 * Hook to populate ALL open periods' counters for a machine from MPS readings
 */
export function usePopulateAllPeriodCounters() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      machineId,
    }: PopulateAllPeriodsParams) => {
      // Get all open periods for this machine
      const { data: periods, error: periodsError } = await supabase
        .from("copy_billing_periods")
        .select("id, period_start, period_end, counter_start_bw, counter_end_bw")
        .eq("contract_id", contractId)
        .eq("machine_id", machineId)
        .eq("status", "open")
        .order("period_start", { ascending: true });

      if (periodsError) throw periodsError;
      if (!periods || periods.length === 0) {
        throw new Error("Nessun periodo aperto trovato");
      }

      // Get all readings for this machine ordered by date
      const { data: readings, error: readingsError } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_date")
        .eq("machine_id", machineId)
        .order("reading_date", { ascending: true });

      if (readingsError) throw readingsError;
      if (!readings || readings.length === 0) {
        throw new Error("Nessuna lettura MPS trovata per questa macchina");
      }

      let updatedCount = 0;

      // For each period, find the appropriate readings
      for (const period of periods) {
        // Find nearest reading <= period_start
        const startReadings = readings.filter(r => r.reading_date <= period.period_start);
        const startReading = startReadings.length > 0 ? startReadings[startReadings.length - 1] : null;

        // Find nearest reading <= period_end
        const endReadings = readings.filter(r => r.reading_date <= period.period_end);
        const endReading = endReadings.length > 0 ? endReadings[endReadings.length - 1] : null;

        const updateData: Record<string, number | null> = {};

        // Update start counter if we have a reading and current value is 0 or null
        if (startReading && (!period.counter_start_bw || period.counter_start_bw === 0)) {
          updateData.counter_start_bw = startReading.counter_bw;
          updateData.counter_start_color = startReading.counter_color || 0;
        }

        // Update end counter if we have a different reading than start
        if (endReading && 
            (!startReading || endReading.reading_date !== startReading.reading_date) &&
            (!period.counter_end_bw || period.counter_end_bw === 0)) {
          updateData.counter_end_bw = endReading.counter_bw;
          updateData.counter_end_color = endReading.counter_color || 0;
        }

        if (Object.keys(updateData).length > 0) {
          const { error: updateError } = await supabase
            .from("copy_billing_periods")
            .update(updateData)
            .eq("id", period.id);

          if (updateError) {
            console.error(`Error updating period ${period.id}:`, updateError);
          } else {
            updatedCount++;
          }
        }
      }

      return { contractId, updatedCount, totalPeriods: periods.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.contractId] });
      toast.success(`${data.updatedCount}/${data.totalPeriods} periodi aggiornati da MPS`);
    },
    onError: (error: Error) => {
      console.error("Error populating all counters:", error);
      toast.error(error.message || "Errore nell'aggiornamento contatori");
    },
  });
}

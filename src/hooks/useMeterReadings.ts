import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { calculateCopiesWithValidation } from "./useCopyBillingMeterReadings";

export type ReadingSource = "manuale" | "mps_monitor" | "email" | "portale" | "installazione";

export interface MeterReading {
  id: string;
  machine_id: string;
  contract_id: string | null;
  reading_date: string;
  counter_bw: number;
  counter_color: number;
  delta_bw: number;
  delta_color: number;
  excess_bw: number;
  excess_color: number;
  excess_cost: number;
  source: ReadingSource;
  billed: boolean;
  billing_date: string | null;
  invoice_number: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  reading_at?: string | null;
  // Joined data
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
    client?: {
      id: string;
      company_name: string;
    } | null;
  } | null;
}

export interface CreateMeterReadingData {
  machine_id: string;
  contract_id?: string | null;
  reading_date: string; // YYYY-MM-DD
  reading_at?: string; // ISO datetime
  counter_bw: number;
  counter_color?: number;
  source?: ReadingSource;
  notes?: string | null;
  is_test_reading?: boolean;
  test_copies_bw?: number;
  test_copies_color?: number;
}

export const useMeterReadings = () => {
  return useQuery({
    queryKey: ["meter-readings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meter_readings")
        .select(`
          *,
          machine:machines(
            id, brand, model, serial_number,
            client:clients(id, company_name)
          )
        `)
        .order("reading_at", { ascending: false, nullsFirst: false })
        .order("reading_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as MeterReading[];
    },
  });
};

export const useMeterReadingsByMachine = (machineId: string | null) => {
  return useQuery({
    queryKey: ["meter-readings", "machine", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from("meter_readings")
        .select("*")
        .eq("machine_id", machineId)
        .order("reading_at", { ascending: false, nullsFirst: false })
        .order("reading_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as MeterReading[];
    },
    enabled: !!machineId,
  });
};

// Hook per ottenere le letture in un periodo specifico
export const useMeterReadingsByPeriod = (periodStart: string | null, periodEnd: string | null) => {
  return useQuery({
    queryKey: ["meter-readings", "period", periodStart, periodEnd],
    queryFn: async () => {
      if (!periodStart || !periodEnd) return [];
      
      const { data, error } = await supabase
        .from("meter_readings")
        .select(`
          *,
          machine:machines(
            id, brand, model, serial_number,
            client:clients(id, company_name)
          )
        `)
        .gte("reading_date", periodStart)
        .lte("reading_date", periodEnd)
        .order("reading_date", { ascending: false });

      if (error) throw error;
      return data as MeterReading[];
    },
    enabled: !!periodStart && !!periodEnd,
  });
};

// Hook per ottenere le letture non fatturate (anche quelle senza eccedenza per mostrare nel periodo)
export const useUnbilledReadings = () => {
  return useQuery({
    queryKey: ["meter-readings", "unbilled"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meter_readings")
        .select(`
          *,
          machine:machines(
            id, brand, model, serial_number,
            client:clients(id, company_name)
          )
        `)
        .eq("billed", false)
        .gt("excess_cost", 0)
        .order("reading_at", { ascending: false, nullsFirst: false })
        .order("reading_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as MeterReading[];
    },
  });
};

export const useCreateMeterReading = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (readingData: CreateMeterReadingData) => {
      const readingAt = readingData.reading_at ?? new Date().toISOString();
      const readingDate = readingData.reading_date || readingAt.split("T")[0];

      // Get the chronologically PREVIOUS reading (before the selected date)
      const { data: prevReadings } = await supabase
        .from("meter_readings")
        .select("id, counter_bw, counter_color, reading_at, reading_date, created_at")
        .eq("machine_id", readingData.machine_id)
        .lt("reading_at", readingAt)
        .order("reading_at", { ascending: false, nullsFirst: false })
        .limit(1);

      const prevReading = prevReadings?.[0];
      const delta_bw = prevReading 
        ? readingData.counter_bw - prevReading.counter_bw 
        : readingData.counter_bw;
      const delta_color = prevReading && readingData.counter_color
        ? readingData.counter_color - (prevReading.counter_color || 0)
        : readingData.counter_color || 0;

      // Get contract to calculate excess
      let excess_bw = 0;
      let excess_color = 0;
      let excess_cost = 0;

      if (readingData.contract_id) {
        const { data: contract } = await supabase
          .from("contracts")
          .select("included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color")
          .eq("id", readingData.contract_id)
          .single();

        if (contract) {
          excess_bw = Math.max(0, delta_bw - (contract.included_copies_bw || 0));
          excess_color = Math.max(0, delta_color - (contract.included_copies_color || 0));
          excess_cost = (excess_bw * (contract.extra_copy_cost_bw || 0)) + 
                       (excess_color * (contract.extra_copy_cost_color || 0));
        }
      }

      // Insert the new reading
      const { data, error } = await supabase
        .from("meter_readings")
        .insert({
          ...readingData,
          reading_at: readingAt,
          reading_date: readingDate,
          delta_bw,
          delta_color,
          excess_bw,
          excess_color,
          excess_cost,
        })
        .select()
        .single();

      if (error) throw error;

      // Recalculate delta of the reading that comes AFTER the new one
      const { data: nextReadings } = await supabase
        .from("meter_readings")
        .select("id, counter_bw, counter_color")
        .eq("machine_id", readingData.machine_id)
        .gt("reading_at", readingAt)
        .order("reading_at", { ascending: true })
        .limit(1);

      if (nextReadings && nextReadings.length > 0) {
        const nextR = nextReadings[0];
        const newDeltaBw = nextR.counter_bw - readingData.counter_bw;
        const newDeltaColor = (nextR.counter_color || 0) - (readingData.counter_color || 0);
        await supabase
          .from("meter_readings")
          .update({ delta_bw: newDeltaBw, delta_color: newDeltaColor })
          .eq("id", nextR.id);
      }

      // Update machine counters ONLY if this is the most recent reading
      const isLatest = !nextReadings || nextReadings.length === 0;
      if (isLatest) {
        await supabase
          .from("machines")
          .update({
            current_counter_bw: readingData.counter_bw,
            current_counter_color: readingData.counter_color || 0,
            last_reading_date: readingDate,
          })
          .eq("id", readingData.machine_id);
      }

      // Auto-recalculate copy_billing_rows for the contract
      if (readingData.contract_id) {
        try {
          const { data: billingRows } = await supabase
            .from('copy_billing_rows')
            .select('*')
            .eq('contract_id', readingData.contract_id)
            .eq('status', 'to_process');

          if (billingRows && billingRows.length > 0) {
            for (const row of billingRows) {
              if (!row.counter_group_id) continue;

              const { copiesProduced, missingReadings } = await calculateCopiesWithValidation(
                row.counter_group_id,
                row.counter_type as 'bw' | 'color',
                row.period_from,
                row.period_to
              );

              const copiesExcess = Math.max(0, copiesProduced - (row.copies_included || 0));
              const totalAmount = copiesExcess * (row.price_per_copy || 0);

              let notes = row.notes || '';
              if (missingReadings.length > 0) {
                const missingNote = `⚠ Letture mancanti: ${missingReadings.map(m => m.serialNumber).join(', ')}`;
                notes = notes.replace(/⚠ Letture mancanti:.*$/m, '').trim();
                notes = notes ? `${notes}\n${missingNote}` : missingNote;
              } else {
                notes = notes.replace(/⚠ Letture mancanti:.*$/m, '').trim();
              }

              await supabase
                .from('copy_billing_rows')
                .update({
                  copies_produced: copiesProduced,
                  copies_excess: copiesExcess,
                  total_amount: totalAmount,
                  notes: notes || null,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', row.id);
            }
            console.log(`Auto-recalculated ${billingRows.length} copy billing rows for contract ${readingData.contract_id}`);
          }
        } catch (err) {
          console.error('Error auto-recalculating copy billing rows:', err);
        }
      }

      return data as MeterReading;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["copy-billing-rows"] });
      toast.success("Lettura registrata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella registrazione della lettura");
      console.error(error);
    },
  });
};

export const useUpdateMeterReading = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...readingData }: Partial<MeterReading> & { id: string }) => {
      const { data, error } = await supabase
        .from("meter_readings")
        .update(readingData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as MeterReading;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      toast.success("Lettura aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della lettura");
      console.error(error);
    },
  });
};

export const useMarkReadingsAsBilled = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ readingIds, invoiceNumber }: { readingIds: string[]; invoiceNumber: string }) => {
      const { error } = await supabase
        .from("meter_readings")
        .update({
          billed: true,
          billing_date: new Date().toISOString().split("T")[0],
          invoice_number: invoiceNumber,
        })
        .in("id", readingIds);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      toast.success("Letture marcate come fatturate");
    },
    onError: (error) => {
      toast.error("Errore nella marcatura delle letture");
      console.error(error);
    },
  });
};

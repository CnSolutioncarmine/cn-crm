import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SyncMPSReadingsParams {
  machineId: string;
  mpsDeviceId: string;
  counterMono?: number;
  counterColor?: number;
}

export function useSyncMPSReadings() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ machineId, mpsDeviceId, counterMono, counterColor }: SyncMPSReadingsParams) => {
      if (counterMono === undefined && counterColor === undefined) {
        throw new Error("Nessun contatore disponibile da MPS Monitor");
      }
      
      // Get the previous reading to calculate delta - using reading_at for chronological order
      const now = new Date();
      const readingAt = now.toISOString();
      const readingDate = readingAt.split("T")[0];
      
      const { data: prevReadings } = await supabase
        .from("meter_readings")
        .select("counter_bw, counter_color, reading_at, reading_date, created_at")
        .eq("machine_id", machineId)
        .lt("reading_at", readingAt) // Only readings BEFORE now
        .order("reading_at", { ascending: false, nullsFirst: false })
        .limit(1);

      const prevReading = prevReadings?.[0];
      const newCounterBw = counterMono || 0;
      const newCounterColor = counterColor || 0;
      
      // Check if counters have changed
      if (prevReading) {
        const prevBw = prevReading.counter_bw || 0;
        const prevColor = prevReading.counter_color || 0;
        
        if (newCounterBw === prevBw && newCounterColor === prevColor) {
          throw new Error("Contatori invariati rispetto all'ultima lettura");
        }
        
        // Validate counters don't go backwards
        if (newCounterBw < prevBw || newCounterColor < prevColor) {
          throw new Error("I contatori MPS sono inferiori all'ultima lettura registrata");
        }
      }
      
      const delta_bw = prevReading 
        ? newCounterBw - prevReading.counter_bw 
        : newCounterBw;
      const delta_color = prevReading 
        ? newCounterColor - (prevReading.counter_color || 0)
        : newCounterColor;

      // Get contract to calculate excess
      const { data: machine } = await supabase
        .from("machines")
        .select("client_id")
        .eq("id", machineId)
        .single();
        
      let excess_bw = 0;
      let excess_color = 0;
      let excess_cost = 0;
      let contractId: string | null = null;

      // Try to find active contract for this machine
      const { data: contractMachine } = await supabase
        .from("contract_machines")
        .select("contract_id, included_copies_bw, included_copies_color, extra_copy_cost_bw, extra_copy_cost_color")
        .eq("machine_id", machineId)
        .is("end_date", null)
        .limit(1)
        .single();
      
      if (contractMachine) {
        contractId = contractMachine.contract_id;
        excess_bw = Math.max(0, delta_bw - (contractMachine.included_copies_bw || 0));
        excess_color = Math.max(0, delta_color - (contractMachine.included_copies_color || 0));
        excess_cost = (excess_bw * (contractMachine.extra_copy_cost_bw || 0)) + 
                     (excess_color * (contractMachine.extra_copy_cost_color || 0));
      }

      // readingAt and readingDate already defined above

      // Insert the reading with source = mps_monitor
      const { data, error } = await supabase
        .from("meter_readings")
        .insert({
          machine_id: machineId,
          contract_id: contractId,
          reading_at: readingAt,
          reading_date: readingDate,
          counter_bw: newCounterBw,
          counter_color: newCounterColor,
          delta_bw,
          delta_color,
          excess_bw,
          excess_color,
          excess_cost,
          source: "mps_monitor",
          notes: `Lettura automatica da MPS Monitor (Device ID: ${mpsDeviceId})`,
        })
        .select()
        .single();

      if (error) throw error;

      // Update machine current counters and mps_last_sync
      await supabase
        .from("machines")
        .update({
          current_counter_bw: newCounterBw,
          current_counter_color: newCounterColor,
          last_reading_date: readingDate,
          mps_last_sync: readingAt,
        })
        .eq("id", machineId);

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Lettura MPS Monitor sincronizzata con successo");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Errore nella sincronizzazione");
      console.error("Sync error:", error);
    },
  });
}

// Hook for bulk sync - used by cron job
export function useBulkSyncMPSReadings() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("mps-sync-readings", {
        body: { action: "syncAll" },
      });
      
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["meter-readings"] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success(`Sincronizzate ${data.synced || 0} letture MPS Monitor`);
    },
    onError: (error) => {
      toast.error("Errore nella sincronizzazione massiva");
      console.error(error);
    },
  });
}

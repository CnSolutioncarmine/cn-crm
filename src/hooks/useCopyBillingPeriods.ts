import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { addMonths, format, startOfMonth, endOfMonth, differenceInMonths } from "date-fns";

export interface CopyBillingPeriod {
  id: string;
  contract_id: string;
  counter_group_id: string | null;
  contract_machine_id: string | null;
  machine_id: string | null;
  period_start: string;
  period_end: string;
  period_number: number;
  counter_start_bw: number;
  counter_end_bw: number | null;
  counter_start_color: number;
  counter_end_color: number | null;
  copies_produced_bw: number;
  copies_produced_color: number;
  copies_included_bw: number;
  copies_included_color: number;
  copies_excess_bw: number;
  copies_excess_color: number;
  rollover_in_bw: number;
  rollover_in_color: number;
  rollover_out_bw: number;
  rollover_out_color: number;
  unit_cost_bw: number;
  unit_cost_color: number;
  tier_breakdown: any;
  total_cost: number;
  status: "open" | "closed" | "invoiced";
  invoice_id: string | null;
  billed_at: string | null;
  company_id: string | null;
  created_at: string;
  updated_at: string;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
  };
}

export type BillingFrequency = "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual";

export function useCopyBillingPeriods(contractId: string | undefined) {
  return useQuery({
    queryKey: ["copy-billing-periods", contractId],
    queryFn: async () => {
      if (!contractId) return [];

      const { data, error } = await supabase
        .from("copy_billing_periods")
        .select(`
          *,
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("contract_id", contractId)
        .order("period_start", { ascending: false });

      if (error) throw error;
      return data as CopyBillingPeriod[];
    },
    enabled: !!contractId,
  });
}

export function useGenerateBillingPeriods() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      contractId,
      machineId,
      contractMachineId,
      startDate,
      endDate,
      frequency,
      includedCopiesBw,
      includedCopiesColor,
      extraCostBw,
      extraCostColor,
      initialCounterBw,
      initialCounterColor,
    }: {
      contractId: string;
      machineId: string;
      contractMachineId?: string;
      startDate: string;
      endDate: string;
      frequency: BillingFrequency;
      includedCopiesBw: number;
      includedCopiesColor: number;
      extraCostBw: number;
      extraCostColor: number;
      initialCounterBw?: number;
      initialCounterColor?: number;
    }) => {
      const periods: any[] = [];
      let periodStart = new Date(startDate);
      const contractEnd = new Date(endDate);
      let periodNumber = 1;

      const monthsPerPeriod: Record<BillingFrequency, number> = {
        monthly: 1,
        bimonthly: 2,
        quarterly: 3,
        semiannual: 6,
        annual: 12,
      };

      const interval = monthsPerPeriod[frequency];

      while (periodStart < contractEnd) {
        let periodEnd = addMonths(periodStart, interval);
        periodEnd = new Date(Math.min(periodEnd.getTime(), contractEnd.getTime()));
        
        // Adjust to end of month
        periodEnd = endOfMonth(addMonths(startOfMonth(periodEnd), 0));
        if (periodEnd > contractEnd) {
          periodEnd = contractEnd;
        }

        periods.push({
          contract_id: contractId,
          machine_id: machineId,
          contract_machine_id: contractMachineId,
          period_start: format(periodStart, "yyyy-MM-dd"),
          period_end: format(periodEnd, "yyyy-MM-dd"),
          period_number: periodNumber,
          counter_start_bw: periodNumber === 1 ? (initialCounterBw || 0) : 0,
          counter_start_color: periodNumber === 1 ? (initialCounterColor || 0) : 0,
          copies_included_bw: includedCopiesBw,
          copies_included_color: includedCopiesColor,
          unit_cost_bw: extraCostBw,
          unit_cost_color: extraCostColor,
          status: "open",
          company_id: currentCompany?.id,
        });

        periodStart = addMonths(periodStart, interval);
        periodNumber++;
      }

      // Check for existing periods
      const { data: existing } = await supabase
        .from("copy_billing_periods")
        .select("id")
        .eq("contract_id", contractId)
        .eq("machine_id", machineId);

      if (existing && existing.length > 0) {
        throw new Error("Esistono già periodi per questa macchina. Eliminarli prima di rigenerare.");
      }

      const { data, error } = await supabase
        .from("copy_billing_periods")
        .insert(periods)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", variables.contractId] });
      toast.success("Periodi di fatturazione generati");
    },
    onError: (error: Error) => {
      console.error("Error generating periods:", error);
      toast.error(error.message || "Errore nella generazione dei periodi");
    },
  });
}

export function useUpdateBillingPeriod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      id, 
      contractId,
      ...data 
    }: Partial<CopyBillingPeriod> & { id: string; contractId: string }) => {
      const { data: result, error } = await supabase
        .from("copy_billing_periods")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { ...result, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.contractId] });
    },
    onError: (error) => {
      console.error("Error updating period:", error);
      toast.error("Errore nell'aggiornamento del periodo");
    },
  });
}

export function useCloseBillingPeriod() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      contractId,
      counterEndBw,
      counterEndColor,
      copyRollover = false,
    }: {
      id: string;
      contractId: string;
      counterEndBw: number;
      counterEndColor: number;
      copyRollover?: boolean;
    }) => {
      // Get current period
      const { data: period, error: fetchError } = await supabase
        .from("copy_billing_periods")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;

      // Calculate copies produced
      const copiesProducedBw = Math.max(0, counterEndBw - period.counter_start_bw);
      const copiesProducedColor = Math.max(0, counterEndColor - period.counter_start_color);

      // Calculate available copies (included + rollover in)
      const availableBw = period.copies_included_bw + period.rollover_in_bw;
      const availableColor = period.copies_included_color + period.rollover_in_color;

      // Calculate excess
      const excessBw = Math.max(0, copiesProducedBw - availableBw);
      const excessColor = Math.max(0, copiesProducedColor - availableColor);

      // Calculate rollover out (unused copies)
      const rolloverOutBw = copyRollover ? Math.max(0, availableBw - copiesProducedBw) : 0;
      const rolloverOutColor = copyRollover ? Math.max(0, availableColor - copiesProducedColor) : 0;

      // Calculate total cost
      const totalCost = 
        (excessBw * Number(period.unit_cost_bw)) + 
        (excessColor * Number(period.unit_cost_color));

      // Update period
      const { data: updated, error: updateError } = await supabase
        .from("copy_billing_periods")
        .update({
          counter_end_bw: counterEndBw,
          counter_end_color: counterEndColor,
          copies_produced_bw: copiesProducedBw,
          copies_produced_color: copiesProducedColor,
          copies_excess_bw: excessBw,
          copies_excess_color: excessColor,
          rollover_out_bw: rolloverOutBw,
          rollover_out_color: rolloverOutColor,
          total_cost: totalCost,
          status: "closed",
        })
        .eq("id", id)
        .select()
        .single();

      if (updateError) throw updateError;

      // If rollover enabled, update next period's rollover_in
      if (copyRollover && (rolloverOutBw > 0 || rolloverOutColor > 0)) {
        const { data: nextPeriod } = await supabase
          .from("copy_billing_periods")
          .select("id")
          .eq("contract_id", contractId)
          .eq("machine_id", period.machine_id)
          .gt("period_start", period.period_end)
          .order("period_start", { ascending: true })
          .limit(1)
          .single();

        if (nextPeriod) {
          await supabase
            .from("copy_billing_periods")
            .update({
              rollover_in_bw: rolloverOutBw,
              rollover_in_color: rolloverOutColor,
            })
            .eq("id", nextPeriod.id);
        }
      }

      return { ...updated, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.contractId] });
      toast.success("Periodo chiuso con successo");
    },
    onError: (error) => {
      console.error("Error closing period:", error);
      toast.error("Errore nella chiusura del periodo");
    },
  });
}

export function useDeleteBillingPeriods() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      contractId, 
      machineId 
    }: { 
      contractId: string; 
      machineId?: string 
    }) => {
      let query = supabase
        .from("copy_billing_periods")
        .delete()
        .eq("contract_id", contractId)
        .eq("status", "open");

      if (machineId) {
        query = query.eq("machine_id", machineId);
      }

      const { error } = await query;
      if (error) throw error;
      return { contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.contractId] });
      toast.success("Periodi aperti eliminati");
    },
    onError: (error) => {
      console.error("Error deleting periods:", error);
      toast.error("Errore nell'eliminazione dei periodi");
    },
  });
}

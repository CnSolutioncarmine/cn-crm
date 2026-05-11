import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ForcedBillingPeriod {
  id: string;
  contract_id: string;
  counter_group_id: string | null;
  counter_type: string;
  period_from: string;
  period_to: string;
  forced_reason: string | null;
  forced_at: string | null;
  invoice_number: string | null;
  pending_readings_recovered: boolean;
  pending_recovered_at: string | null;
  copies_produced: number | null;
  copies_excess: number | null;
}

/**
 * Returns all copy_billing_rows that were force-billed without readings.
 * Useful to show "in attesa di letture" badges on contracts and remind
 * the user that the next period must absorb those copies.
 */
export function useForcedBillingPeriods(contractIds: string[] | null) {
  return useQuery({
    queryKey: ["forced-billing-periods", (contractIds || []).slice().sort().join(",")],
    enabled: !!contractIds && contractIds.length > 0,
    staleTime: 30_000,
    queryFn: async (): Promise<Map<string, ForcedBillingPeriod[]>> => {
      const { data, error } = await supabase
        .from("copy_billing_rows")
        .select(
          "id, contract_id, counter_group_id, counter_type, period_from, period_to, forced_reason, forced_at, invoice_number, pending_readings_recovered, pending_recovered_at, copies_produced, copies_excess",
        )
        .eq("forced_billing", true)
        .in("contract_id", contractIds!)
        .order("period_from", { ascending: true });
      if (error) throw error;
      const map = new Map<string, ForcedBillingPeriod[]>();
      for (const r of data || []) {
        const arr = map.get(r.contract_id) || [];
        arr.push(r as ForcedBillingPeriod);
        map.set(r.contract_id, arr);
      }
      return map;
    },
  });
}
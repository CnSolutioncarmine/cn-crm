import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PriceTier {
  id: string;
  from_copies: number;
  to_copies: number | null;
  price_per_copy: number;
  position: number;
}

export interface CounterGroupWithTiers {
  id: string;
  name: string;
  counter_type: 'bw' | 'color';
  billing_frequency: string;
  processing_frequency: string;
  machine_id: string | null;
  page_format?: "a4" | "a5";
  priceTiers: PriceTier[];
}

export function useCopyCounterGroupsWithTiers(contractId: string) {
  return useQuery({
    queryKey: ["copy-counter-groups-with-tiers", contractId],
    queryFn: async () => {
      if (!contractId) return [];

      // Fetch groups
      const { data: groups, error: groupsError } = await supabase
        .from("copy_counter_groups")
        .select("id, name, counter_type, billing_frequency, processing_frequency, machine_id, page_format")
        .eq("contract_id", contractId);

      if (groupsError) throw groupsError;
      if (!groups || groups.length === 0) return [];

      // Fetch all tiers for these groups
      const groupIds = groups.map(g => g.id);
      const { data: tiers, error: tiersError } = await supabase
        .from("copy_price_tiers")
        .select("*")
        .in("counter_group_id", groupIds)
        .order("position");

      if (tiersError) throw tiersError;

      // Map tiers to groups
      return groups.map(group => ({
        ...group,
        priceTiers: (tiers || [])
          .filter(t => t.counter_group_id === group.id)
          .map(t => ({
            id: t.id,
            from_copies: t.from_copies,
            to_copies: t.to_copies,
            price_per_copy: t.price_per_copy,
            position: t.position,
          })),
      })) as CounterGroupWithTiers[];
    },
    enabled: !!contractId,
  });
}

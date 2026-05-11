import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

/**
 * Checks if a client has at least one active rental/service contract.
 * Used to gate purchase of products marked with requires_contract.
 */
export function useCustomerHasContract(clientId: string | null) {
  return useQuery({
    queryKey: ["customer-has-contract", clientId],
    queryFn: async () => {
      if (!clientId) return false;

      const { count, error } = await supabase
        .from("contracts")
        .select("id", { count: "exact", head: true })
        .eq("company_id", STOREFRONT_COMPANY_ID)
        .eq("client_id", clientId)
        .in("status", ["attivo"])
        .limit(1);

      if (error) {
        console.error("Error checking contract:", error);
        return false;
      }

      return (count ?? 0) > 0;
    },
    enabled: !!clientId,
    staleTime: 1000 * 60 * 10, // 10 minutes
  });
}

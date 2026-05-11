import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AnomalyReason {
  id: string;
  company_id: string | null;
  code: string;
  label: string;
  is_default: boolean;
  is_active: boolean;
}

export function useAnomalyReasons(companyId?: string | null) {
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: ["delivery-anomaly-reasons", companyId || "global"],
    queryFn: async (): Promise<AnomalyReason[]> => {
      const { data, error } = await supabase
        .from("delivery_anomaly_reasons")
        .select("id, company_id, code, label, is_default, is_active")
        .eq("is_active", true)
        .order("is_default", { ascending: false })
        .order("label", { ascending: true });
      if (error) throw error;
      return (data || []) as AnomalyReason[];
    },
    staleTime: 5 * 60_000,
  });

  const createReason = useMutation({
    mutationFn: async ({ code, label }: { code: string; label: string }) => {
      if (!companyId) throw new Error("Nessuna azienda selezionata");
      const { data, error } = await supabase
        .from("delivery_anomaly_reasons")
        .insert({ company_id: companyId, code, label, is_default: false, is_active: true })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-anomaly-reasons"] });
    },
  });

  return {
    reasons: list.data || [],
    isLoading: list.isLoading,
    createReason,
  };
}

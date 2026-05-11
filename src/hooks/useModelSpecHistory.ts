import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type SpecHistoryEntry = {
  id: string;
  spec_id: string | null;
  model_id: string;
  company_id: string;
  action: string;
  spec_group: string | null;
  spec_key: string | null;
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  created_at: string;
};

export function useModelSpecHistory(modelId: string | null | undefined) {
  return useQuery({
    queryKey: ["model-spec-history", modelId],
    queryFn: async () => {
      if (!modelId) return [];
      const { data, error } = await supabase
        .from("model_spec_history")
        .select("*")
        .eq("model_id", modelId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as SpecHistoryEntry[];
    },
    enabled: !!modelId,
  });
}

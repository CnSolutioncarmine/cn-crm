import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type PartCompatibility = {
  id: string;
  part_id: string;
  compatible_model_id: string;
  company_id: string;
  notes: string | null;
  created_at: string;
};

export function usePartCompatibilities(partId: string | null | undefined) {
  return useQuery({
    queryKey: ["part-compatibility", partId],
    queryFn: async () => {
      if (!partId) return [];
      const { data, error } = await supabase
        .from("model_part_compatibility")
        .select("*")
        .eq("part_id", partId);
      if (error) throw error;
      return data as PartCompatibility[];
    },
    enabled: !!partId,
  });
}

export function useModelPartCompatibilities(modelId: string | null | undefined) {
  return useQuery({
    queryKey: ["model-parts-compatibility", modelId],
    queryFn: async () => {
      if (!modelId) return [];
      // Get all parts for this model, then get their compatibilities
      const { data: parts, error: partsError } = await supabase
        .from("model_parts")
        .select("id")
        .eq("model_id", modelId);
      if (partsError) throw partsError;
      if (!parts?.length) return [];

      const partIds = parts.map(p => p.id);
      const { data, error } = await supabase
        .from("model_part_compatibility")
        .select("*")
        .in("part_id", partIds);
      if (error) throw error;
      return data as PartCompatibility[];
    },
    enabled: !!modelId,
  });
}

export function useAddPartCompatibility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { part_id: string; compatible_model_id: string; company_id: string; notes?: string }) => {
      const { data: result, error } = await supabase
        .from("model_part_compatibility")
        .insert(data)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["part-compatibility", d.part_id] });
      qc.invalidateQueries({ queryKey: ["model-parts-compatibility"] });
      toast.success("Compatibilità aggiunta");
    },
    onError: () => toast.error("Errore nell'aggiunta della compatibilità"),
  });
}

export function useRemovePartCompatibility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, partId }: { id: string; partId: string }) => {
      const { error } = await supabase.from("model_part_compatibility").delete().eq("id", id);
      if (error) throw error;
      return partId;
    },
    onSuccess: (partId) => {
      qc.invalidateQueries({ queryKey: ["part-compatibility", partId] });
      qc.invalidateQueries({ queryKey: ["model-parts-compatibility"] });
      toast.success("Compatibilità rimossa");
    },
    onError: () => toast.error("Errore nella rimozione"),
  });
}

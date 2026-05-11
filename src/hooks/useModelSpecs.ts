import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ModelSpec = {
  id: string;
  model_id: string;
  company_id: string;
  spec_group: string;
  spec_key: string;
  spec_value: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type ModelSpecInsert = {
  model_id: string;
  company_id: string;
  spec_group: string;
  spec_key: string;
  spec_value?: string;
  sort_order?: number;
};

export function useModelSpecs(modelId: string | null | undefined) {
  return useQuery({
    queryKey: ["model-specs", modelId],
    queryFn: async () => {
      if (!modelId) return [];
      const { data, error } = await supabase
        .from("model_specs")
        .select("*")
        .eq("model_id", modelId)
        .order("spec_group")
        .order("sort_order");
      if (error) throw error;
      return data as ModelSpec[];
    },
    enabled: !!modelId,
  });
}

export function useCreateModelSpec() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (spec: ModelSpecInsert) => {
      const { data, error } = await supabase
        .from("model_specs")
        .insert(spec)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["model-specs", d.model_id] });
    },
    onError: () => toast.error("Errore nel salvataggio della specifica"),
  });
}

export function useBulkCreateModelSpecs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (specs: ModelSpecInsert[]) => {
      if (!specs.length) return [];
      const { data, error } = await supabase
        .from("model_specs")
        .insert(specs)
        .select();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      if (vars.length) qc.invalidateQueries({ queryKey: ["model-specs", vars[0].model_id] });
      toast.success("Template caricato con successo");
    },
    onError: () => toast.error("Errore nel caricamento del template"),
  });
}

export function useUpdateModelSpec() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ModelSpec> & { id: string }) => {
      const { data, error } = await supabase
        .from("model_specs")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ["model-specs", d.model_id] });
    },
    onError: () => toast.error("Errore nell'aggiornamento"),
  });
}

export function useDeleteModelSpec() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase.from("model_specs").delete().eq("id", id);
      if (error) throw error;
      return modelId;
    },
    onSuccess: (modelId) => {
      qc.invalidateQueries({ queryKey: ["model-specs", modelId] });
      toast.success("Specifica eliminata");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });
}

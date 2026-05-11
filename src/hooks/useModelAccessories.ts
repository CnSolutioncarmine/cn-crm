import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ModelAccessory = {
  id: string;
  model_id: string;
  company_id: string;
  code: string;
  description: string | null;
  brand: string | null;
  category: string;
  purchase_price: number | null;
  list_price: number | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ModelAccessoryInsert = {
  model_id: string;
  company_id: string;
  code: string;
  description?: string | null;
  brand?: string | null;
  category?: string;
  purchase_price?: number | null;
  list_price?: number | null;
  is_active?: boolean;
  notes?: string | null;
};

export function useModelAccessories(modelId: string | null | undefined, includeInactive = false) {
  return useQuery({
    queryKey: ["model-accessories", modelId, includeInactive],
    queryFn: async () => {
      if (!modelId) return [];
      let query = supabase
        .from("model_accessories")
        .select("*")
        .eq("model_id", modelId)
        .order("code", { ascending: true });

      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ModelAccessory[];
    },
    enabled: !!modelId,
  });
}

export function useCreateModelAccessory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (accessory: ModelAccessoryInsert) => {
      const { data, error } = await supabase
        .from("model_accessories")
        .insert(accessory)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["model-accessories", data.model_id] });
      toast.success("Optional aggiunto al catalogo modello");
    },
    onError: () => {
      toast.error("Errore nell'aggiunta dell'optional");
    },
  });
}

export function useCopyAccessoriesToModels() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      accessories,
      targetModelIds,
      companyId,
    }: {
      accessories: ModelAccessory[];
      targetModelIds: string[];
      companyId: string;
    }) => {
      const rows = targetModelIds.flatMap(targetId =>
        accessories.map(acc => ({
          model_id: targetId,
          company_id: companyId,
          code: acc.code,
          description: acc.description,
          brand: acc.brand,
          category: acc.category,
          purchase_price: acc.purchase_price,
          list_price: acc.list_price,
          notes: acc.notes,
          is_active: true,
        }))
      );
      const { error } = await supabase.from("model_accessories").insert(rows);
      if (error) throw error;
      return targetModelIds;
    },
    onSuccess: (targetIds) => {
      targetIds.forEach(id =>
        queryClient.invalidateQueries({ queryKey: ["model-accessories", id] })
      );
      toast.success(`Optional copiati su ${targetIds.length} modell${targetIds.length === 1 ? "o" : "i"}`);
    },
    onError: () => {
      toast.error("Errore nella copia degli optional");
    },
  });
}

export function useUpdateModelAccessory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ModelAccessory> & { id: string }) => {
      const { data, error } = await supabase
        .from("model_accessories")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["model-accessories", data.model_id] });
      toast.success("Optional aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento dell'optional");
    },
  });
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ModelSoftware = {
  id: string;
  model_id: string;
  company_id: string;
  category: string;
  name: string;
  vendor: string | null;
  version: string | null;
  license_type: string | null;
  license_key: string | null;
  license_expiry: string | null;
  seats: number | null;
  purchase_price: number | null;
  annual_cost: number | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ModelSoftwareInsert = {
  model_id: string;
  company_id: string;
  category?: string;
  name: string;
  vendor?: string | null;
  version?: string | null;
  license_type?: string | null;
  license_key?: string | null;
  license_expiry?: string | null;
  seats?: number | null;
  purchase_price?: number | null;
  annual_cost?: number | null;
  notes?: string | null;
  is_active?: boolean;
};

export function useModelSoftware(modelId: string | null | undefined, includeInactive = false) {
  return useQuery({
    queryKey: ["model-software", modelId, includeInactive],
    queryFn: async () => {
      if (!modelId) return [];
      let query = supabase
        .from("model_software")
        .select("*")
        .eq("model_id", modelId)
        .order("name", { ascending: true });

      if (!includeInactive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ModelSoftware[];
    },
    enabled: !!modelId,
  });
}

export function useCreateModelSoftware() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (software: ModelSoftwareInsert) => {
      const { data, error } = await supabase
        .from("model_software")
        .insert(software)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["model-software", data.model_id] });
      toast.success("Software aggiunto al catalogo modello");
    },
    onError: () => {
      toast.error("Errore nell'aggiunta del software");
    },
  });
}

export function useUpdateModelSoftware() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ModelSoftware> & { id: string }) => {
      const { data, error } = await supabase
        .from("model_software")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["model-software", data.model_id] });
      toast.success("Software aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento del software");
    },
  });
}

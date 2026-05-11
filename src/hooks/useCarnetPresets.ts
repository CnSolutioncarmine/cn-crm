import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface CarnetPreset {
  id: string;
  company_id: string;
  hours: number;
  price: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export function useCarnetPresets() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["carnet-presets", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from("carnet_presets")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("sort_order")
        .order("hours");
      if (error) throw error;
      return data as CarnetPreset[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateCarnetPreset() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: { hours: number; price: number; sort_order?: number }) => {
      if (!currentCompany?.id) throw new Error("No company");
      const { data: result, error } = await supabase
        .from("carnet_presets")
        .insert({ ...data, company_id: currentCompany.id })
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carnet-presets", currentCompany?.id] });
      toast.success("Preset creato");
    },
    onError: () => toast.error("Errore nella creazione del preset"),
  });
}

export function useUpdateCarnetPreset() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CarnetPreset> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("carnet_presets")
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carnet-presets", currentCompany?.id] });
      toast.success("Preset aggiornato");
    },
    onError: () => toast.error("Errore nell'aggiornamento del preset"),
  });
}

export function useDeleteCarnetPreset() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("carnet_presets")
        .update({ is_active: false })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carnet-presets", currentCompany?.id] });
      toast.success("Preset eliminato");
    },
    onError: () => toast.error("Errore nell'eliminazione del preset"),
  });
}

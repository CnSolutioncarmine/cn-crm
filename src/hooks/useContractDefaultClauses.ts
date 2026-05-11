import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type ClauseCategory = "included" | "paid" | "article";

export interface ContractDefaultClause {
  id: string;
  company_id: string | null;
  text: string;
  category: ClauseCategory;
  default_enabled: boolean;
  contract_types: string[];
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateDefaultClauseData {
  text: string;
  category: ClauseCategory;
  default_enabled?: boolean;
  contract_types?: string[];
  sort_order?: number;
}

export function useContractDefaultClauses() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-default-clauses", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("contract_default_clauses")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("category")
        .order("sort_order");

      if (error) throw error;
      return data as ContractDefaultClause[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateDefaultClause() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateDefaultClauseData) => {
      if (!currentCompany?.id) throw new Error("No company selected");

      const { data: result, error } = await supabase
        .from("contract_default_clauses")
        .insert({
          ...data,
          company_id: currentCompany.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-default-clauses", currentCompany?.id] });
      toast.success("Clausola creata");
    },
    onError: (error) => {
      console.error("Error creating clause:", error);
      toast.error("Errore nella creazione della clausola");
    },
  });
}

export function useUpdateDefaultClause() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<ContractDefaultClause> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("contract_default_clauses")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-default-clauses", currentCompany?.id] });
      toast.success("Clausola aggiornata");
    },
    onError: (error) => {
      console.error("Error updating clause:", error);
      toast.error("Errore nell'aggiornamento della clausola");
    },
  });
}

export function useDeleteDefaultClause() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (id: string) => {
      // Soft delete by setting is_active to false
      const { error } = await supabase
        .from("contract_default_clauses")
        .update({ is_active: false })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contract-default-clauses", currentCompany?.id] });
      toast.success("Clausola eliminata");
    },
    onError: (error) => {
      console.error("Error deleting clause:", error);
      toast.error("Errore nell'eliminazione della clausola");
    },
  });
}

export const CONTRACT_TYPES_OPTIONS = [
  { value: "noleggio", label: "Noleggio" },
  { value: "noleggio_finanziato", label: "Noleggio Finanziato" },
  { value: "noleggio_diretto", label: "Noleggio Diretto" },
  { value: "full_service", label: "Full Service" },
  { value: "pay_per_copy", label: "Pay per Copy" },
  { value: "assistenza", label: "Assistenza" },
  { value: "carnet_ore", label: "Carnet Ore" },
];

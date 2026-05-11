import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface EcommerceMarkupRule {
  id: string;
  company_id: string | null;
  name: string;
  rule_type: "category" | "brand" | "sku";
  rule_value: string;
  markup_percent: number;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useEcommerceMarkupRules() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ecommerce-markup-rules", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("ecommerce_markup_rules")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("priority", { ascending: false });

      if (error) throw error;
      return data as EcommerceMarkupRule[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateMarkupRule() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (rule: Omit<EcommerceMarkupRule, "id" | "company_id" | "created_at" | "updated_at">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("ecommerce_markup_rules")
        .insert({ ...rule, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-markup-rules"] });
      toast.success("Regola markup creata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateMarkupRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...rule }: Partial<EcommerceMarkupRule> & { id: string }) => {
      const { data, error } = await supabase
        .from("ecommerce_markup_rules")
        .update(rule)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-markup-rules"] });
      toast.success("Regola aggiornata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteMarkupRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ecommerce_markup_rules")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-markup-rules"] });
      toast.success("Regola eliminata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

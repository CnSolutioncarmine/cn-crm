import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface CompanyTarget {
  id: string;
  company_id: string | null;
  year: number;
  target_ebitda: number | null;
  target_revenue: number | null;
  target_mdc: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanyTargetInput {
  year: number;
  target_ebitda?: number | null;
  target_revenue?: number | null;
  target_mdc?: number | null;
  notes?: string | null;
}

export function useCompanyTargets(year?: number) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["company-targets", currentCompany?.id, year],
    queryFn: async () => {
      let query = supabase
        .from("company_targets")
        .select("*")
        .eq("company_id", currentCompany?.id);

      if (year) {
        query = query.eq("year", year);
      }

      const { data, error } = await query.order("year", { ascending: false });

      if (error) throw error;
      return data as CompanyTarget[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCompanyTarget(year: number) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["company-target", currentCompany?.id, year],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_targets")
        .select("*")
        .eq("company_id", currentCompany?.id)
        .eq("year", year)
        .maybeSingle();

      if (error) throw error;
      return data as CompanyTarget | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpsertCompanyTarget() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: CompanyTargetInput) => {
      const { data, error } = await supabase
        .from("company_targets")
        .upsert(
          {
            company_id: currentCompany?.id,
            year: input.year,
            target_ebitda: input.target_ebitda,
            target_revenue: input.target_revenue,
            target_mdc: input.target_mdc,
            notes: input.notes,
          },
          { onConflict: "company_id,year" }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["company-targets"] });
      queryClient.invalidateQueries({ queryKey: ["company-target", currentCompany?.id, variables.year] });
      toast.success("Target salvato con successo");
    },
    onError: (error) => {
      console.error("Error upserting company target:", error);
      toast.error("Errore nel salvare il target");
    },
  });
}

export function useDeleteCompanyTarget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("company_targets")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-targets"] });
      toast.success("Target eliminato");
    },
    onError: (error) => {
      console.error("Error deleting company target:", error);
      toast.error("Errore nell'eliminare il target");
    },
  });
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export function usePdfCompilations(templateId?: string) {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const queryClient = useQueryClient();

  const compilationsQuery = useQuery({
    queryKey: ["pdf-compilations", companyId, templateId],
    queryFn: async () => {
      if (!companyId) return [];
      let q = supabase
        .from("pdf_template_compilations")
        .select("*, template:pdf_visual_templates(name, category)")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (templateId) q = q.eq("template_id", templateId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const deleteCompilation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pdf_template_compilations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-compilations"] });
      toast.success("Compilazione eliminata");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });

  return {
    compilations: compilationsQuery.data || [],
    isLoading: compilationsQuery.isLoading,
    deleteCompilation,
    refetch: compilationsQuery.refetch,
  };
}

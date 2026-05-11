import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface CompanyObjective {
  id: string;
  company_id: string | null;
  area: "organizzazione" | "gestione_controllo" | "vendite_scalare" | "generale";
  objective: string;
  metric: string | null;
  target_value: number | null;
  current_value: number | null;
  target_date: string | null;
  status: "in_progress" | "completed" | "blocked" | "cancelled";
  priority: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export type CompanyObjectiveInput = Omit<CompanyObjective, "id" | "created_at" | "updated_at">;

export const OBJECTIVE_AREAS = [
  { value: "organizzazione", label: "Organizzazione", icon: "🏢", color: "bg-blue-100 text-blue-800" },
  { value: "gestione_controllo", label: "Gestione e Controllo", icon: "📊", color: "bg-emerald-100 text-emerald-800" },
  { value: "vendite_scalare", label: "Vendite e Scalare", icon: "🚀", color: "bg-purple-100 text-purple-800" },
  { value: "generale", label: "Generale", icon: "🎯", color: "bg-amber-100 text-amber-800" },
] as const;

export const OBJECTIVE_STATUS = [
  { value: "in_progress", label: "In Corso", color: "bg-blue-100 text-blue-800" },
  { value: "completed", label: "Completato", color: "bg-emerald-100 text-emerald-800" },
  { value: "blocked", label: "Bloccato", color: "bg-red-100 text-red-800" },
  { value: "cancelled", label: "Annullato", color: "bg-gray-100 text-gray-800" },
] as const;

export function useCompanyObjectives(area?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["company-objectives", currentCompany?.id, area],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("company_objectives")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("priority", { ascending: true })
        .order("created_at", { ascending: false });

      if (area) {
        query = query.eq("area", area);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as CompanyObjective[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateCompanyObjective() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (objective: Omit<CompanyObjectiveInput, "company_id">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data, error } = await supabase
        .from("company_objectives")
        .insert({ ...objective, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-objectives"] });
      toast({ title: "Obiettivo creato" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateCompanyObjective() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CompanyObjective> & { id: string }) => {
      const { error } = await supabase
        .from("company_objectives")
        .update(data)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-objectives"] });
      toast({ title: "Obiettivo aggiornato" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteCompanyObjective() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("company_objectives")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-objectives"] });
      toast({ title: "Obiettivo eliminato" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Stats for dashboard
export function useObjectivesStats() {
  const { data: objectives, isLoading } = useCompanyObjectives();

  const stats = {
    total: 0,
    inProgress: 0,
    completed: 0,
    blocked: 0,
    completionRate: 0,
    byArea: {} as Record<string, number>,
  };

  if (objectives) {
    stats.total = objectives.length;
    stats.inProgress = objectives.filter(o => o.status === "in_progress").length;
    stats.completed = objectives.filter(o => o.status === "completed").length;
    stats.blocked = objectives.filter(o => o.status === "blocked").length;
    stats.completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

    objectives.forEach(o => {
      stats.byArea[o.area] = (stats.byArea[o.area] || 0) + 1;
    });
  }

  return { stats, isLoading };
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { SalesTrainingType } from "./useAISalesTraining";

export interface SalesStrategySuggestion {
  id: string;
  company_id: string | null;
  suggestion_type: SalesTrainingType;
  name: string;
  description: string | null;
  trigger_keywords: string[];
  response_template: string;
  products_to_suggest: any[];
  confidence_score: number;
  source_insight: string | null;
  status: 'pending' | 'applied' | 'dismissed';
  auto_applied: boolean;
  applied_training_id: string | null;
  created_at: string;
  processed_at: string | null;
}

export interface AutoApplySettings {
  id: string;
  company_id: string;
  is_enabled: boolean;
  min_confidence_threshold: number;
  allowed_types: SalesTrainingType[];
  daily_limit: number;
  notify_on_apply: boolean;
  notification_email: string | null;
}

export function useSalesStrategySuggestions() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-strategy-suggestions", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("ai_sales_strategy_suggestions")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("confidence_score", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as SalesStrategySuggestion[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePendingSuggestions() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["sales-strategy-suggestions-pending", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("ai_sales_strategy_suggestions")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("status", "pending")
        .order("confidence_score", { ascending: false });

      if (error) throw error;
      return (data || []) as SalesStrategySuggestion[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAutoApplySettings() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["auto-apply-settings", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      const { data, error } = await supabase
        .from("ai_sales_auto_apply_settings")
        .select("*")
        .eq("company_id", currentCompany.id)
        .maybeSingle();

      if (error) throw error;
      return data as AutoApplySettings | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useGenerateSuggestions() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Company not found");

      const response = await supabase.functions.invoke("ai-sales-strategy-assistant", {
        body: {
          action: "suggest",
          companyId: currentCompany.id,
        },
      });

      if (response.error) throw new Error(response.error.message);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["sales-strategy-suggestions"] });
      toast.success(`Generati ${data.suggestions?.length || 0} suggerimenti`);
    },
    onError: (error) => {
      toast.error("Errore nella generazione: " + error.message);
    },
  });
}

export function useApplySuggestion() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (suggestionId: string) => {
      if (!currentCompany?.id) throw new Error("Company not found");

      const response = await supabase.functions.invoke("ai-sales-strategy-assistant", {
        body: {
          action: "apply",
          companyId: currentCompany.id,
          suggestionId,
        },
      });

      if (response.error) throw new Error(response.error.message);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-strategy-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      toast.success("Strategia applicata con successo!");
    },
    onError: (error) => {
      toast.error("Errore nell'applicazione: " + error.message);
    },
  });
}

export function useDismissSuggestion() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (suggestionId: string) => {
      if (!currentCompany?.id) throw new Error("Company not found");

      const response = await supabase.functions.invoke("ai-sales-strategy-assistant", {
        body: {
          action: "dismiss",
          companyId: currentCompany.id,
          suggestionId,
        },
      });

      if (response.error) throw new Error(response.error.message);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-strategy-suggestions"] });
      toast.success("Suggerimento ignorato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateAutoApplySettings() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (settings: Partial<AutoApplySettings>) => {
      if (!currentCompany?.id) throw new Error("Company not found");

      // Check if settings exist
      const { data: existing } = await supabase
        .from("ai_sales_auto_apply_settings")
        .select("id")
        .eq("company_id", currentCompany.id)
        .maybeSingle();

      if (existing) {
        const { data, error } = await supabase
          .from("ai_sales_auto_apply_settings")
          .update({
            ...settings,
            updated_at: new Date().toISOString(),
          })
          .eq("company_id", currentCompany.id)
          .select()
          .single();

        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase
          .from("ai_sales_auto_apply_settings")
          .insert({
            company_id: currentCompany.id,
            is_enabled: settings.is_enabled ?? false,
            min_confidence_threshold: settings.min_confidence_threshold ?? 80,
            allowed_types: settings.allowed_types ?? ['upsell', 'crosssell', 'bundle'],
            daily_limit: settings.daily_limit ?? 3,
            notify_on_apply: settings.notify_on_apply ?? true,
            notification_email: settings.notification_email,
          })
          .select()
          .single();

        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auto-apply-settings"] });
      toast.success("Impostazioni salvate");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio: " + error.message);
    },
  });
}

export function useRunAutoApply() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Company not found");

      const response = await supabase.functions.invoke("ai-sales-strategy-assistant", {
        body: {
          action: "auto_apply",
          companyId: currentCompany.id,
        },
      });

      if (response.error) throw new Error(response.error.message);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["sales-strategy-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      if (data.applied_count > 0) {
        toast.success(`${data.applied_count} strategie applicate automaticamente`);
      } else {
        toast.info("Nessuna strategia da applicare automaticamente");
      }
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

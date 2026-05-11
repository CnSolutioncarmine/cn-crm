import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface SystemAlert {
  id: string;
  company_id: string;
  alert_type: string;
  severity: 'info' | 'warning' | 'critical';
  entity_type: string;
  entity_id: string | null;
  title: string;
  description: string | null;
  details: Record<string, any> | null;
  recommended_action: string | null;
  is_read: boolean;
  is_resolved: boolean;
  resolved_action: string | null;
  created_at: string;
  read_at: string | null;
  resolved_at: string | null;
}

export interface DecisionSuggestion {
  id: string;
  company_id: string;
  suggestion_type: string;
  entity_type: string;
  entity_id: string | null;
  priority: number;
  title: string;
  rationale: string | null;
  expected_impact: Record<string, any> | null;
  status: 'pending' | 'accepted' | 'rejected' | 'deferred';
  created_at: string;
  updated_at: string;
}

// Fetch system alerts
export function useSystemAlerts(options?: { unreadOnly?: boolean; severity?: string }) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["system-alerts", currentCompany?.id, options],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("system_alerts")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_resolved", false)
        .order("created_at", { ascending: false });

      if (options?.unreadOnly) {
        query = query.eq("is_read", false);
      }
      if (options?.severity) {
        query = query.eq("severity", options.severity);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data as SystemAlert[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Fetch unread count
export function useUnreadAlertCount() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["alerts-count", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return { total: 0, critical: 0 };

      const { data, error } = await supabase
        .from("system_alerts")
        .select("severity")
        .eq("company_id", currentCompany.id)
        .eq("is_read", false)
        .eq("is_resolved", false);

      if (error) throw error;

      const critical = (data || []).filter(a => a.severity === "critical").length;
      return { total: data?.length || 0, critical };
    },
    enabled: !!currentCompany?.id,
  });
}

// Mark alert as read
export function useMarkAlertRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("system_alerts")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["alerts-count"] });
    },
  });
}

// Resolve alert
export function useResolveAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ alertId, action }: { alertId: string; action: string }) => {
      const { error } = await supabase
        .from("system_alerts")
        .update({
          is_resolved: true,
          resolved_action: action,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", alertId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["alerts-count"] });
      toast.success("Alert risolto");
    },
    onError: () => {
      toast.error("Errore nella risoluzione dell'alert");
    },
  });
}

// Decision Suggestions
export function useDecisionSuggestions(options?: { status?: string }) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["decision-suggestions", currentCompany?.id, options],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("decision_suggestions")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("priority", { ascending: true })
        .order("created_at", { ascending: false });

      if (options?.status) {
        query = query.eq("status", options.status);
      } else {
        query = query.eq("status", "pending");
      }

      const { data, error } = await query.limit(20);
      if (error) throw error;
      return data as DecisionSuggestion[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Update suggestion status
export function useUpdateSuggestionStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: DecisionSuggestion['status'] }) => {
      const { error } = await supabase
        .from("decision_suggestions")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["decision-suggestions"] });
      const messages: Record<string, string> = {
        accepted: "Suggerimento accettato",
        rejected: "Suggerimento rifiutato",
        deferred: "Suggerimento rimandato",
      };
      toast.success(messages[variables.status] || "Suggerimento aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento del suggerimento");
    },
  });
}

// Create manual alert
export function useCreateAlert() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: { alert_type: string; entity_type: string; title: string; severity?: string; description?: string }) => {
      const { error } = await supabase
        .from("system_alerts")
        .insert({
          company_id: currentCompany?.id,
          alert_type: data.alert_type,
          entity_type: data.entity_type,
          title: data.title,
          severity: data.severity || 'info',
          description: data.description,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["alerts-count"] });
    },
  });
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Json } from "@/integrations/supabase/types";

export interface AutomationAction {
  id: string;
  automation_id: string;
  action_type: 'send_email' | 'create_task' | 'notify_user' | 'update_field' | 'webhook';
  action_config: Json;
  position: number;
  created_at: string;
}

export interface PipelineAutomation {
  id: string;
  company_id: string;
  pipeline_id: string;
  name: string;
  description: string | null;
  trigger_type: 'stage_enter' | 'stage_exit' | 'won' | 'lost' | 'days_in_stage' | 'value_threshold';
  trigger_stage_id: string | null;
  trigger_config: Json;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  automation_actions?: AutomationAction[];
  pipeline_stages?: { name: string } | null;
  pipelines?: { name: string } | null;
}

export interface AutomationLog {
  id: string;
  automation_id: string;
  opportunity_id: string;
  action_type: string;
  status: 'success' | 'failed' | 'pending';
  result: Json | null;
  executed_at: string;
  pipeline_automations?: { name: string } | null;
  sales_opportunities?: { name: string } | null;
}

export function usePipelineAutomations(pipelineId?: string | null) {
  return useQuery({
    queryKey: ["pipeline-automations", pipelineId],
    queryFn: async () => {
      let query = supabase
        .from("pipeline_automations")
        .select(`
          *,
          automation_actions(*),
          pipeline_stages(name),
          pipelines(name)
        `)
        .order("created_at", { ascending: false });

      if (pipelineId) {
        query = query.eq("pipeline_id", pipelineId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as PipelineAutomation[];
    },
  });
}

export function useAutomationLogs(automationId?: string) {
  return useQuery({
    queryKey: ["automation-logs", automationId],
    queryFn: async () => {
      let query = supabase
        .from("automation_logs")
        .select(`*`)
        .order("executed_at", { ascending: false })
        .limit(100);

      if (automationId) {
        query = query.eq("automation_id", automationId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as AutomationLog[];
    },
  });
}

export function useCreateAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      pipeline_id: string;
      name: string;
      description?: string;
      trigger_type: PipelineAutomation['trigger_type'];
      trigger_stage_id?: string | null;
      trigger_config?: Json;
      actions: { action_type: string; action_config: Json; position?: number }[];
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: membership } = await supabase
        .from("company_memberships")
        .select("company_id")
        .eq("user_id", user.id)
        .eq("is_default", true)
        .single();

      if (!membership) throw new Error("No company");

      const { data: automation, error: automationError } = await supabase
        .from("pipeline_automations")
        .insert({
          company_id: membership.company_id,
          pipeline_id: data.pipeline_id,
          name: data.name,
          description: data.description,
          trigger_type: data.trigger_type,
          trigger_stage_id: data.trigger_stage_id,
          trigger_config: data.trigger_config || {},
        })
        .select()
        .single();

      if (automationError) throw automationError;

      if (data.actions.length > 0) {
        const actionsToInsert = data.actions.map((action, index) => ({
          automation_id: automation.id,
          action_type: action.action_type,
          action_config: action.action_config as Json,
          position: action.position ?? index,
        }));

        const { error: actionsError } = await supabase
          .from("automation_actions")
          .insert(actionsToInsert);

        if (actionsError) throw actionsError;
      }

      return automation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-automations"] });
      toast.success("Automazione creata con successo");
    },
    onError: (error) => {
      console.error("Error creating automation:", error);
      toast.error("Errore nella creazione dell'automazione");
    },
  });
}

export function useUpdateAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      name?: string;
      description?: string;
      trigger_type?: PipelineAutomation['trigger_type'];
      trigger_stage_id?: string | null;
      trigger_config?: Json;
      is_active?: boolean;
      actions?: { id?: string; action_type: string; action_config: Json; position?: number }[];
    }) => {
      const { id, actions, ...updates } = data;

      const { error: automationError } = await supabase
        .from("pipeline_automations")
        .update(updates)
        .eq("id", id);

      if (automationError) throw automationError;

      if (actions) {
        await supabase.from("automation_actions").delete().eq("automation_id", id);

        if (actions.length > 0) {
          const actionsToInsert = actions.map((action, index) => ({
            automation_id: id,
            action_type: action.action_type,
            action_config: action.action_config as Json,
            position: action.position ?? index,
          }));

          const { error: actionsError } = await supabase
            .from("automation_actions")
            .insert(actionsToInsert);

          if (actionsError) throw actionsError;
        }
      }

      return { id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-automations"] });
      toast.success("Automazione aggiornata");
    },
    onError: (error) => {
      console.error("Error updating automation:", error);
      toast.error("Errore nell'aggiornamento");
    },
  });
}

export function useDeleteAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("pipeline_automations")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-automations"] });
      toast.success("Automazione eliminata");
    },
    onError: (error) => {
      console.error("Error deleting automation:", error);
      toast.error("Errore nell'eliminazione");
    },
  });
}

export function useToggleAutomation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("pipeline_automations")
        .update({ is_active })
        .eq("id", id);

      if (error) throw error;
      return { id, is_active };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-automations"] });
      toast.success(data.is_active ? "Automazione attivata" : "Automazione disattivata");
    },
    onError: (error) => {
      console.error("Error toggling automation:", error);
      toast.error("Errore nel cambio stato");
    },
  });
}

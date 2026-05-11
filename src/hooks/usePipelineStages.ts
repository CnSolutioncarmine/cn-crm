import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PipelineStage } from "./usePipelines";

export function usePipelineStages(pipelineId: string | null) {
  return useQuery({
    queryKey: ['pipeline-stages', pipelineId],
    queryFn: async () => {
      if (!pipelineId) return [];
      
      const { data, error } = await supabase
        .from('pipeline_stages')
        .select('*')
        .eq('pipeline_id', pipelineId)
        .order('position', { ascending: true });

      if (error) throw error;
      return (data as PipelineStage[]) || [];
    },
    enabled: !!pipelineId,
  });
}

export function useCreateStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      pipeline_id: string;
      name: string;
      color?: string;
      position: number;
      is_won_stage?: boolean;
      is_lost_stage?: boolean;
    }) => {
      // If setting as won stage, unset others
      if (data.is_won_stage) {
        await supabase
          .from('pipeline_stages')
          .update({ is_won_stage: false })
          .eq('pipeline_id', data.pipeline_id);
      }

      // If setting as lost stage, unset others
      if (data.is_lost_stage) {
        await supabase
          .from('pipeline_stages')
          .update({ is_lost_stage: false })
          .eq('pipeline_id', data.pipeline_id);
      }

      const { data: stage, error } = await supabase
        .from('pipeline_stages')
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return stage;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline-stages', variables.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipeline', variables.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      toast.success('Stato aggiunto');
    },
    onError: (error) => {
      toast.error('Errore nell\'aggiunta dello stato');
      console.error(error);
    },
  });
}

export function useUpdateStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, pipeline_id, ...data }: {
      id: string;
      pipeline_id: string;
      name?: string;
      color?: string;
      is_won_stage?: boolean;
      is_lost_stage?: boolean;
    }) => {
      // If setting as won stage, unset others
      if (data.is_won_stage) {
        await supabase
          .from('pipeline_stages')
          .update({ is_won_stage: false })
          .eq('pipeline_id', pipeline_id)
          .neq('id', id);
      }

      // If setting as lost stage, unset others
      if (data.is_lost_stage) {
        await supabase
          .from('pipeline_stages')
          .update({ is_lost_stage: false })
          .eq('pipeline_id', pipeline_id)
          .neq('id', id);
      }

      const { data: stage, error } = await supabase
        .from('pipeline_stages')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return stage;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline-stages', variables.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipeline', variables.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      toast.success('Stato aggiornato');
    },
    onError: (error) => {
      toast.error('Errore nell\'aggiornamento dello stato');
      console.error(error);
    },
  });
}

export function useDeleteStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, pipeline_id }: { id: string; pipeline_id: string }) => {
      // Check if there are opportunities in this stage
      const { count } = await supabase
        .from('sales_opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('stage_id', id);

      if (count && count > 0) {
        throw new Error('Impossibile eliminare: ci sono opportunità in questo stato');
      }

      const { error } = await supabase
        .from('pipeline_stages')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return { pipeline_id };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline-stages', result.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipeline', result.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      toast.success('Stato eliminato');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Errore nell\'eliminazione dello stato');
    },
  });
}

export function useReorderStages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ pipeline_id, stages }: { pipeline_id: string; stages: { id: string; position: number }[] }) => {
      // Update all stages positions
      const updates = stages.map(stage => 
        supabase
          .from('pipeline_stages')
          .update({ position: stage.position })
          .eq('id', stage.id)
      );

      await Promise.all(updates);
      return { pipeline_id };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['pipeline-stages', result.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipeline', result.pipeline_id] });
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
    },
    onError: (error) => {
      toast.error('Errore nel riordinamento degli stati');
      console.error(error);
    },
  });
}

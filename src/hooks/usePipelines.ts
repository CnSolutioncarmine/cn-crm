import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface Pipeline {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  is_default: boolean | null;
  is_active: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface PipelineStage {
  id: string;
  pipeline_id: string;
  name: string;
  color: string | null;
  position: number;
  is_won_stage: boolean | null;
  is_lost_stage: boolean | null;
  created_at: string;
}

export interface PipelineWithStages extends Pipeline {
  pipeline_stages: PipelineStage[];
}

const DEFAULT_STAGES = [
  { name: 'Lead', color: '#6B7280', position: 0, is_won_stage: false, is_lost_stage: false },
  { name: 'Qualificato', color: '#3B82F6', position: 1, is_won_stage: false, is_lost_stage: false },
  { name: 'Proposta', color: '#F59E0B', position: 2, is_won_stage: false, is_lost_stage: false },
  { name: 'Negoziazione', color: '#8B5CF6', position: 3, is_won_stage: false, is_lost_stage: false },
  { name: 'Vinto', color: '#10B981', position: 4, is_won_stage: true, is_lost_stage: false },
  { name: 'Perso', color: '#EF4444', position: 5, is_won_stage: false, is_lost_stage: true },
];

export function usePipelines() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['pipelines', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('pipelines')
        .select('*, pipeline_stages(*)')
        .eq('company_id', currentCompany.id)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data as PipelineWithStages[]) || [];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useDefaultPipeline() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['default-pipeline', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      const { data, error } = await supabase
        .from('pipelines')
        .select('*, pipeline_stages(*)')
        .eq('company_id', currentCompany.id)
        .eq('is_default', true)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      return data as PipelineWithStages | null;
    },
    enabled: !!currentCompany?.id,
  });
}

export function usePipelineDetails(pipelineId: string | null) {
  return useQuery({
    queryKey: ['pipeline', pipelineId],
    queryFn: async () => {
      if (!pipelineId) return null;
      
      const { data, error } = await supabase
        .from('pipelines')
        .select('*, pipeline_stages(*)')
        .eq('id', pipelineId)
        .single();

      if (error) throw error;
      
      // Sort stages by position
      if (data?.pipeline_stages) {
        data.pipeline_stages.sort((a: PipelineStage, b: PipelineStage) => a.position - b.position);
      }
      
      return data as PipelineWithStages;
    },
    enabled: !!pipelineId,
  });
}

export function useCreatePipeline() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: { name: string; description?: string; is_default?: boolean }) => {
      if (!currentCompany?.id) throw new Error('Nessuna azienda selezionata');

      // If setting as default, unset other defaults
      if (data.is_default) {
        await supabase
          .from('pipelines')
          .update({ is_default: false })
          .eq('company_id', currentCompany.id);
      }

      // Create pipeline
      const { data: pipeline, error: pipelineError } = await supabase
        .from('pipelines')
        .insert({
          company_id: currentCompany.id,
          name: data.name,
          description: data.description,
          is_default: data.is_default || false,
        })
        .select()
        .single();

      if (pipelineError) throw pipelineError;

      // Create default stages
      const stages = DEFAULT_STAGES.map(stage => ({
        ...stage,
        pipeline_id: pipeline.id,
      }));

      const { error: stagesError } = await supabase
        .from('pipeline_stages')
        .insert(stages);

      if (stagesError) throw stagesError;

      return pipeline;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      queryClient.invalidateQueries({ queryKey: ['default-pipeline'] });
      toast.success('Pipeline creata con successo');
    },
    onError: (error) => {
      toast.error('Errore nella creazione della pipeline');
      console.error(error);
    },
  });
}

export function useUpdatePipeline() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; name?: string; description?: string; is_default?: boolean }) => {
      // If setting as default, unset other defaults
      if (data.is_default && currentCompany?.id) {
        await supabase
          .from('pipelines')
          .update({ is_default: false })
          .eq('company_id', currentCompany.id)
          .neq('id', id);
      }

      const { data: pipeline, error } = await supabase
        .from('pipelines')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return pipeline;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      queryClient.invalidateQueries({ queryKey: ['default-pipeline'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      toast.success('Pipeline aggiornata');
    },
    onError: (error) => {
      toast.error('Errore nell\'aggiornamento della pipeline');
      console.error(error);
    },
  });
}

export function useDeletePipeline() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Check if there are opportunities linked
      const { count } = await supabase
        .from('sales_opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('pipeline_id', id);

      if (count && count > 0) {
        throw new Error('Impossibile eliminare: ci sono opportunità collegate a questa pipeline');
      }

      const { error } = await supabase
        .from('pipelines')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      queryClient.invalidateQueries({ queryKey: ['default-pipeline'] });
      toast.success('Pipeline eliminata');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Errore nell\'eliminazione della pipeline');
    },
  });
}

export function useDuplicatePipeline() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (pipelineId: string) => {
      if (!currentCompany?.id) throw new Error('Nessuna azienda selezionata');

      // Get original pipeline with stages
      const { data: original, error: fetchError } = await supabase
        .from('pipelines')
        .select('*, pipeline_stages(*)')
        .eq('id', pipelineId)
        .single();

      if (fetchError) throw fetchError;

      // Create new pipeline
      const { data: newPipeline, error: pipelineError } = await supabase
        .from('pipelines')
        .insert({
          company_id: currentCompany.id,
          name: `${original.name} (copia)`,
          description: original.description,
          is_default: false,
        })
        .select()
        .single();

      if (pipelineError) throw pipelineError;

      // Copy stages
      if (original.pipeline_stages?.length) {
        const stages = original.pipeline_stages.map((stage: PipelineStage) => ({
          pipeline_id: newPipeline.id,
          name: stage.name,
          color: stage.color,
          position: stage.position,
          is_won_stage: stage.is_won_stage,
          is_lost_stage: stage.is_lost_stage,
        }));

        const { error: stagesError } = await supabase
          .from('pipeline_stages')
          .insert(stages);

        if (stagesError) throw stagesError;
      }

      return newPipeline;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines'] });
      toast.success('Pipeline duplicata con successo');
    },
    onError: (error) => {
      toast.error('Errore nella duplicazione della pipeline');
      console.error(error);
    },
  });
}

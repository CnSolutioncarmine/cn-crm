import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { PipelineStage } from "./usePipelines";

export interface Opportunity {
  id: string;
  company_id: string | null;
  pipeline_id: string;
  stage_id: string | null;
  client_id: string | null;
  title: string;
  description: string | null;
  estimated_value: number | null;
  probability: number | null;
  expected_close_date: string | null;
  actual_close_date: string | null;
  stage_changed_at: string | null;
  quote_id: string | null;
  contract_id: string | null;
  assigned_to: string | null;
  source: string | null;
  lost_reason: string | null;
  notes: string | null;
  position: number | null;
  created_at: string;
  updated_at: string;
}

export interface OpportunityWithRelations extends Opportunity {
  clients?: {
    id: string;
    company_name: string;
  } | null;
  pipeline_stages?: PipelineStage | null;
}

export function useOpportunities(pipelineId?: string | null) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['opportunities', currentCompany?.id, pipelineId],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('sales_opportunities')
        .select(`
          *,
          clients(id, company_name),
          pipeline_stages(*)
        `)
        .eq('company_id', currentCompany.id)
        .order('position', { ascending: true });

      if (pipelineId) {
        query = query.eq('pipeline_id', pipelineId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data as OpportunityWithRelations[]) || [];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useOpportunityDetails(id: string | null) {
  return useQuery({
    queryKey: ['opportunity', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from('sales_opportunities')
        .select(`
          *,
          clients(id, company_name),
          pipeline_stages(*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data as OpportunityWithRelations;
    },
    enabled: !!id,
  });
}

export function useCreateOpportunity() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: Partial<Opportunity> & { pipeline_id: string }) => {
      if (!currentCompany?.id) throw new Error('Nessuna azienda selezionata');

      // Get the first stage of the pipeline as default
      const { data: stages } = await supabase
        .from('pipeline_stages')
        .select('id')
        .eq('pipeline_id', data.pipeline_id)
        .order('position', { ascending: true })
        .limit(1);

      const firstStageId = stages?.[0]?.id;

      // Get max position in this stage
      const stageId = data.stage_id || firstStageId;
      const { data: maxPos } = await supabase
        .from('sales_opportunities')
        .select('position')
        .eq('pipeline_id', data.pipeline_id)
        .eq('stage_id', stageId)
        .order('position', { ascending: false })
        .limit(1);

      const insertData = {
        title: data.title,
        pipeline_id: data.pipeline_id,
        company_id: currentCompany.id,
        stage_id: stageId,
        position: (maxPos?.[0]?.position ?? -1) + 1,
        client_id: data.client_id,
        description: data.description,
        estimated_value: data.estimated_value,
        probability: data.probability,
        expected_close_date: data.expected_close_date,
        source: data.source,
        notes: data.notes,
      };

      const { data: opportunity, error } = await supabase
        .from('sales_opportunities')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return opportunity;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline-stats'] });
      toast.success('Opportunità creata con successo');
    },
    onError: (error) => {
      toast.error('Errore nella creazione dell\'opportunità');
      console.error(error);
    },
  });
}

export function useUpdateOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Opportunity> & { id: string }) => {
      const updateData: Partial<Opportunity> = { ...data };
      
      // If stage is changing, update stage_changed_at
      if (data.stage_id) {
        updateData.stage_changed_at = new Date().toISOString();
      }

      const { data: opportunity, error } = await supabase
        .from('sales_opportunities')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return opportunity;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      queryClient.invalidateQueries({ queryKey: ['opportunity'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline-stats'] });
      toast.success('Opportunità aggiornata');
    },
    onError: (error) => {
      toast.error('Errore nell\'aggiornamento dell\'opportunità');
      console.error(error);
    },
  });
}

export function useMoveOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, stage_id, position }: { id: string; stage_id: string; position: number }) => {
      const { data: opportunity, error } = await supabase
        .from('sales_opportunities')
        .update({ 
          stage_id, 
          position,
          stage_changed_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return opportunity;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline-stats'] });
    },
    onError: (error) => {
      toast.error('Errore nello spostamento dell\'opportunità');
      console.error(error);
    },
  });
}

export function useDeleteOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sales_opportunities')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline-stats'] });
      toast.success('Opportunità eliminata');
    },
    onError: (error) => {
      toast.error('Errore nell\'eliminazione dell\'opportunità');
      console.error(error);
    },
  });
}

export function usePipelineStats(pipelineId?: string | null) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['pipeline-stats', currentCompany?.id, pipelineId],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      let query = supabase
        .from('sales_opportunities')
        .select(`
          *,
          pipeline_stages(is_won_stage, is_lost_stage)
        `)
        .eq('company_id', currentCompany.id);

      if (pipelineId) {
        query = query.eq('pipeline_id', pipelineId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const opportunities = data || [];
      
      // Filter active (not won/lost)
      const active = opportunities.filter(o => 
        !o.pipeline_stages?.is_won_stage && !o.pipeline_stages?.is_lost_stage
      );
      
      const won = opportunities.filter(o => o.pipeline_stages?.is_won_stage);
      const lost = opportunities.filter(o => o.pipeline_stages?.is_lost_stage);

      // Calculate weighted value (value * probability)
      const weightedValue = active.reduce((sum, o) => {
        const value = Number(o.estimated_value) || 0;
        const prob = (o.probability || 50) / 100;
        return sum + (value * prob);
      }, 0);

      // Total active value
      const totalValue = active.reduce((sum, o) => sum + (Number(o.estimated_value) || 0), 0);

      // This month forecast
      const now = new Date();
      const thisMonth = opportunities.filter(o => {
        if (!o.expected_close_date) return false;
        const closeDate = new Date(o.expected_close_date);
        return closeDate.getMonth() === now.getMonth() && 
               closeDate.getFullYear() === now.getFullYear() &&
               !o.pipeline_stages?.is_won_stage && 
               !o.pipeline_stages?.is_lost_stage;
      });
      const monthForecast = thisMonth.reduce((sum, o) => sum + (Number(o.estimated_value) || 0), 0);

      // Conversion rate (last 90 days)
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      
      const recent = opportunities.filter(o => new Date(o.created_at) >= ninetyDaysAgo);
      const recentWon = recent.filter(o => o.pipeline_stages?.is_won_stage);
      const recentClosed = recent.filter(o => o.pipeline_stages?.is_won_stage || o.pipeline_stages?.is_lost_stage);
      
      const conversionRate = recentClosed.length > 0 
        ? (recentWon.length / recentClosed.length) * 100 
        : 0;

      // Average days to close
      const closedWithDates = won.filter(o => o.actual_close_date);
      const avgDays = closedWithDates.length > 0
        ? closedWithDates.reduce((sum, o) => {
            const created = new Date(o.created_at);
            const closed = new Date(o.actual_close_date!);
            return sum + Math.floor((closed.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
          }, 0) / closedWithDates.length
        : 0;

      return {
        activeCount: active.length,
        totalValue,
        weightedValue,
        monthForecast,
        conversionRate,
        avgDaysToClose: Math.round(avgDays),
        wonCount: won.length,
        lostCount: lost.length,
      };
    },
    enabled: !!currentCompany?.id,
  });
}

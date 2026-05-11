import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuth } from "./useAuth";
import { toast } from "sonner";

export interface OpportunityActivity {
  id: string;
  opportunity_id: string;
  activity_type: 'chiamata' | 'email' | 'meeting' | 'demo' | 'nota' | 'task';
  title: string;
  description: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  is_completed: boolean | null;
  created_by: string | null;
  created_at: string;
}

export function useOpportunityActivities(opportunityId: string | null) {
  return useQuery({
    queryKey: ['opportunity-activities', opportunityId],
    queryFn: async () => {
      if (!opportunityId) return [];
      
      const { data, error } = await supabase
        .from('opportunity_activities')
        .select('*')
        .eq('opportunity_id', opportunityId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data as OpportunityActivity[]) || [];
    },
    enabled: !!opportunityId,
  });
}

export function useUpcomingActivities() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['upcoming-activities', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const now = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('opportunity_activities')
        .select(`
          *,
          sales_opportunities!inner(
            id,
            title,
            company_id,
            clients(company_name)
          )
        `)
        .eq('sales_opportunities.company_id', currentCompany.id)
        .eq('is_completed', false)
        .gte('scheduled_at', now)
        .order('scheduled_at', { ascending: true })
        .limit(10);

      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      opportunity_id: string;
      activity_type: OpportunityActivity['activity_type'];
      title: string;
      description?: string;
      scheduled_at?: string;
    }) => {
      const { data: activity, error } = await supabase
        .from('opportunity_activities')
        .insert({
          ...data,
          created_by: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return activity;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-activities', variables.opportunity_id] });
      queryClient.invalidateQueries({ queryKey: ['upcoming-activities'] });
      toast.success('Attività aggiunta');
    },
    onError: (error) => {
      toast.error('Errore nell\'aggiunta dell\'attività');
      console.error(error);
    },
  });
}

export function useCompleteActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, opportunity_id }: { id: string; opportunity_id: string }) => {
      const { data: activity, error } = await supabase
        .from('opportunity_activities')
        .update({
          is_completed: true,
          completed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return { activity, opportunity_id };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-activities', result.opportunity_id] });
      queryClient.invalidateQueries({ queryKey: ['upcoming-activities'] });
      toast.success('Attività completata');
    },
    onError: (error) => {
      toast.error('Errore nel completamento dell\'attività');
      console.error(error);
    },
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, opportunity_id }: { id: string; opportunity_id: string }) => {
      const { error } = await supabase
        .from('opportunity_activities')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return { opportunity_id };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-activities', result.opportunity_id] });
      queryClient.invalidateQueries({ queryKey: ['upcoming-activities'] });
      toast.success('Attività eliminata');
    },
    onError: (error) => {
      toast.error('Errore nell\'eliminazione dell\'attività');
      console.error(error);
    },
  });
}

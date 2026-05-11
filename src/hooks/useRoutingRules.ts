import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export interface RoutingCondition {
  field: string; // priority, ticket_type, category, client_id, channel, tags, impact
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'in' | 'not_in';
  value: string | string[];
}

export interface RoutingAction {
  type: 'assign_to' | 'set_priority' | 'add_tag' | 'set_category' | 'set_sla_policy' | 'notify';
  value: string | string[];
}

export interface RoutingRule {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  priority: number;
  is_active: boolean;
  conditions: RoutingCondition[];
  actions: RoutingAction[];
  times_matched: number;
  last_matched_at: string | null;
  created_at: string;
  updated_at: string;
}

// Helper to transform DB row to typed RoutingRule
const transformRoutingRule = (data: any): RoutingRule => ({
  ...data,
  conditions: (data.conditions || []) as RoutingCondition[],
  actions: (data.actions || []) as RoutingAction[],
});

export function useRoutingRules() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['routing-rules', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('ticket_routing_rules')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('priority', { ascending: false });
      
      if (error) throw error;
      return (data || []).map(transformRoutingRule);
    },
    enabled: !!currentCompany?.id,
  });
}

export function useRoutingRule(id: string | undefined) {
  return useQuery({
    queryKey: ['routing-rule', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from('ticket_routing_rules')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return transformRoutingRule(data);
    },
    enabled: !!id,
  });
}

export function useCreateRoutingRule() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (data: Partial<RoutingRule> & { name: string }) => {
      const { data: result, error } = await supabase
        .from('ticket_routing_rules')
        .insert([{ 
          name: data.name,
          description: data.description,
          priority: data.priority ?? 0,
          is_active: data.is_active ?? true,
          conditions: (data.conditions || []) as unknown as Json,
          actions: (data.actions || []) as unknown as Json,
          company_id: currentCompany?.id,
        }])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routing-rules'] });
      toast.success('Regola creata con successo');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateRoutingRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<RoutingRule> & { id: string }) => {
      const updateData: any = {
        updated_at: new Date().toISOString(),
      };
      if (data.name !== undefined) updateData.name = data.name;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.priority !== undefined) updateData.priority = data.priority;
      if (data.is_active !== undefined) updateData.is_active = data.is_active;
      if (data.conditions !== undefined) updateData.conditions = data.conditions as unknown as Json;
      if (data.actions !== undefined) updateData.actions = data.actions as unknown as Json;
      
      const { data: result, error } = await supabase
        .from('ticket_routing_rules')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routing-rules'] });
      toast.success('Regola aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteRoutingRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ticket_routing_rules')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routing-rules'] });
      toast.success('Regola eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useToggleRoutingRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('ticket_routing_rules')
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routing-rules'] });
      toast.success('Stato regola aggiornato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

// Hook per testare una regola su un ticket
export function useTestRoutingRule() {
  return useMutation({
    mutationFn: async ({ 
      rule, 
      ticketData 
    }: { 
      rule: RoutingRule; 
      ticketData: Record<string, any>;
    }) => {
      // Evaluate conditions
      const matches = rule.conditions.every(condition => {
        const ticketValue = ticketData[condition.field];
        
        switch (condition.operator) {
          case 'equals':
            return ticketValue === condition.value;
          case 'not_equals':
            return ticketValue !== condition.value;
          case 'contains':
            if (Array.isArray(ticketValue)) {
              return ticketValue.includes(condition.value);
            }
            return String(ticketValue).includes(String(condition.value));
          case 'not_contains':
            if (Array.isArray(ticketValue)) {
              return !ticketValue.includes(condition.value);
            }
            return !String(ticketValue).includes(String(condition.value));
          case 'in':
            return Array.isArray(condition.value) && condition.value.includes(ticketValue);
          case 'not_in':
            return Array.isArray(condition.value) && !condition.value.includes(ticketValue);
          default:
            return false;
        }
      });
      
      return {
        matches,
        rule: rule.name,
        actions: matches ? rule.actions : [],
      };
    },
  });
}

// Escalation Rules
export interface EscalationRule {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  is_active: boolean;
  trigger_type: 'sla_warning' | 'sla_breach' | 'no_response' | 'idle_time' | 'priority_change';
  trigger_config: Record<string, any>;
  action_type: 'notify' | 'escalate_level' | 'reassign' | 'add_watcher' | 'send_email';
  action_config: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export function useEscalationRules() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['escalation-rules', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('ticket_escalation_rules')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('name');
      
      if (error) throw error;
      return data as EscalationRule[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateEscalationRule() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (data: Partial<EscalationRule> & { name: string; trigger_type: string; action_type: string }) => {
      const { data: result, error } = await supabase
        .from('ticket_escalation_rules')
        .insert([{ 
          name: data.name,
          description: data.description,
          is_active: data.is_active ?? true,
          trigger_type: data.trigger_type,
          trigger_config: (data.trigger_config || {}) as unknown as Json,
          action_type: data.action_type,
          action_config: (data.action_config || {}) as unknown as Json,
          company_id: currentCompany?.id,
        }])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['escalation-rules'] });
      toast.success('Regola escalation creata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateEscalationRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<EscalationRule> & { id: string }) => {
      const updateData: any = {
        updated_at: new Date().toISOString(),
      };
      if (data.name !== undefined) updateData.name = data.name;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.is_active !== undefined) updateData.is_active = data.is_active;
      if (data.trigger_type !== undefined) updateData.trigger_type = data.trigger_type;
      if (data.trigger_config !== undefined) updateData.trigger_config = data.trigger_config as unknown as Json;
      if (data.action_type !== undefined) updateData.action_type = data.action_type;
      if (data.action_config !== undefined) updateData.action_config = data.action_config as unknown as Json;
      
      const { data: result, error } = await supabase
        .from('ticket_escalation_rules')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['escalation-rules'] });
      toast.success('Regola escalation aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteEscalationRule() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ticket_escalation_rules')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['escalation-rules'] });
      toast.success('Regola escalation eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

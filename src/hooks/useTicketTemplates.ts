import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { toast } from 'sonner';
import { Json } from '@/integrations/supabase/types';

export interface TicketTemplate {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  ticket_type: string | null;
  priority: string;
  category: string | null;
  default_subject: string | null;
  default_description: string | null;
  default_tags: string[];
  auto_assign_to: string | null;
  sla_policy_id: string | null;
  checklist: { text: string; required: boolean }[];
  is_active: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export type CreateTicketTemplateData = {
  name: string;
  description?: string | null;
  icon?: string;
  color?: string;
  ticket_type?: string | null;
  priority?: string;
  category?: string | null;
  default_subject?: string | null;
  default_description?: string | null;
  default_tags?: string[];
  auto_assign_to?: string | null;
  sla_policy_id?: string | null;
  checklist?: { text: string; required: boolean }[];
  is_active?: boolean;
};

export function useTicketTemplates(options?: { isActive?: boolean }) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['ticket-templates', currentCompany?.id, options],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      let query = supabase
        .from('ticket_templates')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('usage_count', { ascending: false });
      
      if (options?.isActive !== undefined) {
        query = query.eq('is_active', options.isActive);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return (data || []).map(item => ({
        ...item,
        checklist: (item.checklist || []) as { text: string; required: boolean }[],
      })) as TicketTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTicketTemplate(id: string | undefined) {
  return useQuery({
    queryKey: ['ticket-template', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from('ticket_templates')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return {
        ...data,
        checklist: (data.checklist || []) as { text: string; required: boolean }[],
      } as TicketTemplate;
    },
    enabled: !!id,
  });
}

export function useCreateTicketTemplate() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  
  return useMutation({
    mutationFn: async (data: CreateTicketTemplateData) => {
      const { data: result, error } = await supabase
        .from('ticket_templates')
        .insert([{ 
          name: data.name,
          description: data.description,
          icon: data.icon || 'FileText',
          color: data.color || 'blue',
          ticket_type: data.ticket_type,
          priority: data.priority || 'normale',
          category: data.category,
          default_subject: data.default_subject,
          default_description: data.default_description,
          default_tags: data.default_tags || [],
          auto_assign_to: data.auto_assign_to,
          sla_policy_id: data.sla_policy_id,
          checklist: (data.checklist || []) as unknown as Json,
          is_active: data.is_active ?? true,
          company_id: currentCompany?.id,
        }])
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-templates'] });
      toast.success('Template creato con successo');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateTicketTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<TicketTemplate> & { id: string }) => {
      const updateData: any = {
        updated_at: new Date().toISOString(),
      };
      
      if (data.name !== undefined) updateData.name = data.name;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.icon !== undefined) updateData.icon = data.icon;
      if (data.color !== undefined) updateData.color = data.color;
      if (data.ticket_type !== undefined) updateData.ticket_type = data.ticket_type;
      if (data.priority !== undefined) updateData.priority = data.priority;
      if (data.category !== undefined) updateData.category = data.category;
      if (data.default_subject !== undefined) updateData.default_subject = data.default_subject;
      if (data.default_description !== undefined) updateData.default_description = data.default_description;
      if (data.default_tags !== undefined) updateData.default_tags = data.default_tags;
      if (data.auto_assign_to !== undefined) updateData.auto_assign_to = data.auto_assign_to;
      if (data.sla_policy_id !== undefined) updateData.sla_policy_id = data.sla_policy_id;
      if (data.checklist !== undefined) updateData.checklist = data.checklist as unknown as Json;
      if (data.is_active !== undefined) updateData.is_active = data.is_active;
      
      const { data: result, error } = await supabase
        .from('ticket_templates')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-templates'] });
      toast.success('Template aggiornato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useDeleteTicketTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ticket_templates')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-templates'] });
      toast.success('Template eliminato');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useIncrementTemplateUsage() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (templateId: string) => {
      const { data: template } = await supabase
        .from('ticket_templates')
        .select('usage_count')
        .eq('id', templateId)
        .single();
      
      if (!template) return;
      
      await supabase
        .from('ticket_templates')
        .update({ usage_count: (template.usage_count || 0) + 1 })
        .eq('id', templateId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-templates'] });
    },
  });
}

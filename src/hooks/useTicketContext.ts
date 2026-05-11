import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ManualImage {
  name: string;
  url: string;
  context?: string;
}

export interface TicketContext {
  machine: any;
  activeContract: any;
  recentReadings: any[];
  faultHistory: any[];
  similarTickets: any[];
  relevantArticles: any[];
  manuals?: { id: string; file_name: string; manual_type: string; is_parsed: boolean; extracted_images?: ManualImage[] }[];
}

export interface AISuggestions {
  probable_cause: string;
  suggested_solution: string;
  checklist_items: string[];
  parts_to_check?: string[];
  estimated_complexity?: 'simple' | 'medium' | 'complex';
  confidence: number;
  based_on_manual?: boolean;
  manual_reference?: string;
  reference_images?: ManualImage[];
}

export interface ContextualizeResult {
  success: boolean;
  context: TicketContext;
  priorityFactors: Record<string, any>;
  calculatedPriority: string;
  aiSuggestions: AISuggestions | null;
}

export function useContextualizeTicket() {
  return useMutation({
    mutationFn: async (params: {
      ticketId?: string;
      machineId?: string;
      title?: string;
      description?: string;
    }): Promise<ContextualizeResult> => {
      const { data, error } = await supabase.functions.invoke('contextualize-ticket', {
        body: params
      });

      if (error) throw error;
      return data;
    }
  });
}

// Hook for ticket checklist items
export interface ChecklistItem {
  id: string;
  ticket_id: string;
  company_id: string;
  item_order: number;
  description: string;
  is_completed: boolean;
  completed_at: string | null;
  completed_by: string | null;
  notes: string | null;
  created_at: string;
}

export function useTicketChecklist(ticketId: string | null) {
  return useQuery({
    queryKey: ['ticket-checklist', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from('ticket_checklist_items')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('item_order');

      if (error) throw error;
      return data as ChecklistItem[];
    },
    enabled: !!ticketId
  });
}

export function useToggleChecklistItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, isCompleted }: { id: string; isCompleted: boolean }) => {
      const { error } = await supabase
        .from('ticket_checklist_items')
        .update({
          is_completed: isCompleted,
          completed_at: isCompleted ? new Date().toISOString() : null
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-checklist'] });
    }
  });
}

export function useAddChecklistItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId, companyId, description }: { 
      ticketId: string; 
      companyId: string;
      description: string 
    }) => {
      const { data: existing } = await supabase
        .from('ticket_checklist_items')
        .select('item_order')
        .eq('ticket_id', ticketId)
        .order('item_order', { ascending: false })
        .limit(1);

      const nextOrder = (existing?.[0]?.item_order ?? -1) + 1;

      const { error } = await supabase
        .from('ticket_checklist_items')
        .insert({
          ticket_id: ticketId,
          company_id: companyId,
          description,
          item_order: nextOrder
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-checklist'] });
    }
  });
}

// Hook for ticket materials
export interface TicketMaterial {
  id: string;
  ticket_id: string;
  company_id: string;
  material_name: string;
  material_code: string | null;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  from_stock: boolean;
  notes: string | null;
  created_at: string;
}

export function useTicketMaterials(ticketId: string | null) {
  return useQuery({
    queryKey: ['ticket-materials', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from('ticket_materials')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at');

      if (error) throw error;
      return data as TicketMaterial[];
    },
    enabled: !!ticketId
  });
}

export function useAddTicketMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (material: Omit<TicketMaterial, 'id' | 'total_cost' | 'created_at'>) => {
      const { error } = await supabase
        .from('ticket_materials')
        .insert(material);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-materials'] });
    }
  });
}

export function useDeleteTicketMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('ticket_materials')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-materials'] });
    }
  });
}

// Hook for ticket labor
export interface TicketLabor {
  id: string;
  ticket_id: string;
  company_id: string;
  employee_id: string | null;
  labor_type: 'travel' | 'intervention' | 'remote' | 'waiting';
  start_time: string;
  end_time: string | null;
  duration_minutes: number | null;
  hourly_rate: number;
  total_cost: number | null;
  notes: string | null;
  created_at: string;
}

export function useTicketLabor(ticketId: string | null) {
  return useQuery({
    queryKey: ['ticket-labor', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from('ticket_labor')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('start_time');

      if (error) throw error;
      return data as TicketLabor[];
    },
    enabled: !!ticketId
  });
}

export function useAddTicketLabor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (labor: Omit<TicketLabor, 'id' | 'created_at'>) => {
      const { error } = await supabase
        .from('ticket_labor')
        .insert(labor);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-labor'] });
    }
  });
}

// Hook for ticket closure
export interface TicketClosure {
  id: string;
  ticket_id: string;
  company_id: string;
  resolution_type: 'fixed' | 'replaced_part' | 'replaced_machine' | 'installation' | 'not_reproducible' | 'user_error' | 'deferred' | 'external';
  root_cause: string | null;
  solution_applied: string | null;
  preventive_action: string | null;
  customer_trained: boolean;
  follow_up_required: boolean;
  follow_up_date: string | null;
  satisfaction_confirmed: boolean | null;
  bw_counter_before: number | null;
  bw_counter_after: number | null;
  color_counter_before: number | null;
  color_counter_after: number | null;
  total_labor_cost: number;
  total_materials_cost: number;
  total_travel_cost: number;
  total_cost: number;
  contract_impact: string | null;
  created_at: string;
}

export function useTicketClosure(ticketId: string | null) {
  return useQuery({
    queryKey: ['ticket-closure', ticketId],
    queryFn: async () => {
      if (!ticketId) return null;
      const { data, error } = await supabase
        .from('ticket_closure')
        .select('*')
        .eq('ticket_id', ticketId)
        .maybeSingle();

      if (error) throw error;
      return data as TicketClosure | null;
    },
    enabled: !!ticketId
  });
}

export function useCreateTicketClosure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (closure: Omit<TicketClosure, 'id' | 'created_at'>) => {
      const { error } = await supabase
        .from('ticket_closure')
        .upsert(closure, { onConflict: 'ticket_id' });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-closure'] });
    }
  });
}

export function useUpdateTicketClosure() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<TicketClosure> & { id: string }) => {
      const { error } = await supabase
        .from('ticket_closure')
        .update(updates)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-closure'] });
    }
  });
}

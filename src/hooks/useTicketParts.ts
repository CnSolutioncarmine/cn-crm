import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface TicketPart {
  id: string;
  ticket_id: string;
  session_id: string | null;
  company_id: string | null;
  part_type: string;
  part_name: string;
  part_code: string | null;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  is_billable: boolean;
  serial_number: string | null;
  notes: string | null;
  added_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useTicketParts(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-parts', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from('ticket_parts_used')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TicketPart[];
    },
    enabled: !!ticketId,
  });
}

export function useAddTicketPart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      ticket_id: string;
      company_id?: string;
      session_id?: string;
      part_type: string;
      part_name: string;
      part_code?: string;
      quantity: number;
      unit_cost: number;
      is_billable?: boolean;
      serial_number?: string;
      notes?: string;
    }) => {
      const { data, error } = await supabase
        .from('ticket_parts_used')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-parts', data.ticket_id] });
    },
  });
}

export function useDeleteTicketPart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ticketId }: { id: string; ticketId: string }) => {
      const { error } = await supabase
        .from('ticket_parts_used')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return ticketId;
    },
    onSuccess: (ticketId) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-parts', ticketId] });
    },
  });
}

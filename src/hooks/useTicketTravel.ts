import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface TicketTravelEntry {
  id: string;
  ticket_id: string;
  session_id: string | null;
  company_id: string | null;
  travel_type: string;
  km: number;
  km_rate: number;
  toll_cost: number;
  parking_cost: number;
  other_cost: number;
  total_cost: number;
  departure_address: string | null;
  arrival_address: string | null;
  departure_time: string | null;
  arrival_time: string | null;
  travel_minutes: number;
  vehicle_id: string | null;
  notes: string | null;
  added_by: string | null;
  created_at: string;
}

export function useTicketTravel(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-travel', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from('ticket_travel_entries')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TicketTravelEntry[];
    },
    enabled: !!ticketId,
  });
}

export function useAddTicketTravel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      ticket_id: string;
      company_id?: string;
      session_id?: string;
      travel_type?: string;
      km?: number;
      km_rate?: number;
      toll_cost?: number;
      parking_cost?: number;
      other_cost?: number;
      total_cost?: number;
      departure_address?: string;
      arrival_address?: string;
      departure_time?: string;
      arrival_time?: string;
      travel_minutes?: number;
      vehicle_id?: string;
      notes?: string;
    }) => {
      const { data, error } = await supabase
        .from('ticket_travel_entries')
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-travel', data.ticket_id] });
    },
  });
}

export function useDeleteTicketTravel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ticketId }: { id: string; ticketId: string }) => {
      const { error } = await supabase
        .from('ticket_travel_entries')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return ticketId;
    },
    onSuccess: (ticketId) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-travel', ticketId] });
    },
  });
}

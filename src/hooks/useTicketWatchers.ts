import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface TicketWatcher {
  id: string;
  ticket_id: string;
  employee_id: string;
  notification_email: boolean;
  notification_app: boolean;
  created_at: string;
  employee?: {
    id: string;
    first_name: string;
    last_name: string;
  };
}

export function useTicketWatchers(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-watchers', ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      
      const { data, error } = await supabase
        .from('ticket_watchers')
        .select(`
          *,
          employee:employees(id, first_name, last_name)
        `)
        .eq('ticket_id', ticketId);
      
      if (error) throw error;
      return (data || []) as unknown as TicketWatcher[];
    },
    enabled: !!ticketId,
  });
}

export function useAddTicketWatcher() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      ticketId, 
      employeeId,
      notificationEmail = true,
      notificationApp = true,
    }: { 
      ticketId: string; 
      employeeId: string;
      notificationEmail?: boolean;
      notificationApp?: boolean;
    }) => {
      const { error } = await supabase
        .from('ticket_watchers')
        .insert([{
          ticket_id: ticketId,
          employee_id: employeeId,
          notification_email: notificationEmail,
          notification_app: notificationApp,
        }]);
      
      if (error) throw error;
      
      // Log activity
      await supabase.from('ticket_activity_log').insert([{
        ticket_id: ticketId,
        action: 'watcher_added',
        actor_type: 'user',
        metadata: { employee_id: employeeId },
      }]);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-watchers', variables.ticketId] });
      toast.success('Osservatore aggiunto');
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate')) {
        toast.info('Osservatore già presente');
      } else {
        toast.error(`Errore: ${error.message}`);
      }
    },
  });
}

export function useRemoveTicketWatcher() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ ticketId, employeeId }: { ticketId: string; employeeId: string }) => {
      const { error } = await supabase
        .from('ticket_watchers')
        .delete()
        .eq('ticket_id', ticketId)
        .eq('employee_id', employeeId);
      
      if (error) throw error;
      
      // Log activity
      await supabase.from('ticket_activity_log').insert([{
        ticket_id: ticketId,
        action: 'watcher_removed',
        actor_type: 'user',
        metadata: { employee_id: employeeId },
      }]);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-watchers', variables.ticketId] });
      toast.success('Osservatore rimosso');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useUpdateWatcherPreferences() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      id, 
      notificationEmail, 
      notificationApp 
    }: { 
      id: string; 
      notificationEmail?: boolean; 
      notificationApp?: boolean;
    }) => {
      const { error } = await supabase
        .from('ticket_watchers')
        .update({
          notification_email: notificationEmail,
          notification_app: notificationApp,
        })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-watchers'] });
      toast.success('Preferenze aggiornate');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

// Check if current user is watching a ticket
export function useIsWatchingTicket(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['is-watching-ticket', ticketId],
    queryFn: async () => {
      if (!ticketId) return false;
      
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return false;
      
      // Get employee for current user
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.user.id)
        .single();
      
      if (!employee) return false;
      
      const { data, error } = await supabase
        .from('ticket_watchers')
        .select('id')
        .eq('ticket_id', ticketId)
        .eq('employee_id', employee.id)
        .maybeSingle();
      
      if (error) throw error;
      return !!data;
    },
    enabled: !!ticketId,
  });
}

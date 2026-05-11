import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export type TicketAction = 
  | 'created' 
  | 'viewed'
  | 'assigned' 
  | 'status_changed' 
  | 'priority_changed'
  | 'escalated' 
  | 'sla_warning' 
  | 'sla_breached'
  | 'replied' 
  | 'customer_replied'
  | 'attachment_added'
  | 'merged' 
  | 'linked'
  | 'tag_added'
  | 'tag_removed'
  | 'closed' 
  | 'reopened'
  | 'routing_applied'
  | 'internal_note'
  | 'first_response'
  | 'kb_article_linked'
  | 'watcher_added'
  | 'watcher_removed'
  | 'feedback_received';

export type ActorType = 'system' | 'user' | 'customer' | 'automation';

export interface TicketActivityLogEntry {
  id: string;
  ticket_id: string;
  action: TicketAction;
  actor_type: ActorType;
  actor_id: string | null;
  actor_name: string | null;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  metadata: Record<string, any>;
  is_internal: boolean;
  created_at: string;
}

export const actionConfig: Record<TicketAction, { label: string; icon: string; color: string }> = {
  created: { label: 'Ticket creato', icon: 'Plus', color: 'text-green-500' },
  viewed: { label: 'Visualizzato', icon: 'Eye', color: 'text-gray-400' },
  assigned: { label: 'Assegnato', icon: 'UserCheck', color: 'text-blue-500' },
  status_changed: { label: 'Stato modificato', icon: 'RefreshCw', color: 'text-purple-500' },
  priority_changed: { label: 'Priorità modificata', icon: 'AlertTriangle', color: 'text-orange-500' },
  escalated: { label: 'Escalation', icon: 'TrendingUp', color: 'text-red-500' },
  sla_warning: { label: 'Avviso SLA', icon: 'Clock', color: 'text-yellow-500' },
  sla_breached: { label: 'SLA violato', icon: 'AlertCircle', color: 'text-red-600' },
  replied: { label: 'Risposta tecnico', icon: 'MessageSquare', color: 'text-blue-500' },
  customer_replied: { label: 'Risposta cliente', icon: 'MessageCircle', color: 'text-green-500' },
  attachment_added: { label: 'Allegato aggiunto', icon: 'Paperclip', color: 'text-gray-500' },
  merged: { label: 'Ticket uniti', icon: 'GitMerge', color: 'text-purple-500' },
  linked: { label: 'Ticket collegato', icon: 'Link', color: 'text-blue-400' },
  tag_added: { label: 'Tag aggiunto', icon: 'Tag', color: 'text-green-400' },
  tag_removed: { label: 'Tag rimosso', icon: 'X', color: 'text-gray-400' },
  closed: { label: 'Chiuso', icon: 'CheckCircle', color: 'text-green-600' },
  reopened: { label: 'Riaperto', icon: 'RotateCcw', color: 'text-orange-500' },
  routing_applied: { label: 'Regola applicata', icon: 'Workflow', color: 'text-indigo-500' },
  internal_note: { label: 'Nota interna', icon: 'FileText', color: 'text-yellow-600' },
  first_response: { label: 'Prima risposta', icon: 'MessageSquare', color: 'text-green-500' },
  kb_article_linked: { label: 'Articolo KB collegato', icon: 'BookOpen', color: 'text-blue-500' },
  watcher_added: { label: 'Osservatore aggiunto', icon: 'Eye', color: 'text-blue-400' },
  watcher_removed: { label: 'Osservatore rimosso', icon: 'EyeOff', color: 'text-gray-400' },
  feedback_received: { label: 'Feedback ricevuto', icon: 'Star', color: 'text-yellow-500' },
};

export function useTicketActivityLog(ticketId: string | undefined, options?: { includeInternal?: boolean }) {
  const queryClient = useQueryClient();
  
  const query = useQuery({
    queryKey: ['ticket-activity-log', ticketId, options?.includeInternal],
    queryFn: async () => {
      if (!ticketId) return [];
      
      let q = supabase
        .from('ticket_activity_log')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: false });
      
      if (!options?.includeInternal) {
        q = q.eq('is_internal', false);
      }
      
      const { data, error } = await q;
      
      if (error) throw error;
      return data as TicketActivityLogEntry[];
    },
    enabled: !!ticketId,
  });
  
  // Poll for updates instead of realtime (ticket_activity_log removed from Realtime publication)
  useEffect(() => {
    if (!ticketId) return;
    
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['ticket-activity-log', ticketId] });
    }, 5000);
    
    return () => {
      clearInterval(interval);
    };
  }, [ticketId, queryClient]);
  
  return query;
}

export function useLogTicketActivity() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (entry: {
      ticket_id: string;
      action: TicketAction;
      actor_type?: ActorType;
      field_changed?: string;
      old_value?: string;
      new_value?: string;
      metadata?: Record<string, any>;
      is_internal?: boolean;
    }) => {
      const { data: user } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('ticket_activity_log')
        .insert([{
          ...entry,
          actor_type: entry.actor_type || 'user',
          actor_id: user.user?.id,
          actor_name: user.user?.email,
        }]);
      
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['ticket-activity-log', variables.ticket_id] });
    },
  });
}

// Hook per statistiche attività
export function useTicketActivityStats(ticketId: string | undefined) {
  return useQuery({
    queryKey: ['ticket-activity-stats', ticketId],
    queryFn: async () => {
      if (!ticketId) return null;
      
      const { data, error } = await supabase
        .from('ticket_activity_log')
        .select('action, created_at')
        .eq('ticket_id', ticketId);
      
      if (error) throw error;
      
      const stats = {
        totalActivities: data.length,
        replies: data.filter(d => d.action === 'replied').length,
        customerReplies: data.filter(d => d.action === 'customer_replied').length,
        escalations: data.filter(d => d.action === 'escalated').length,
        statusChanges: data.filter(d => d.action === 'status_changed').length,
      };
      
      return stats;
    },
    enabled: !!ticketId,
  });
}

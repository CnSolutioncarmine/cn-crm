import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";

export interface SystemNotification {
  id: string;
  company_id: string | null;
  user_id: string | null;
  type: 'low_stock' | 'payment_due' | 'payment_overdue' | 'order_status' | 'system';
  title: string;
  message: string;
  reference_type: string | null;
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
  read_at: string | null;
}

export function useSystemNotifications() {
  return useQuery({
    queryKey: ['system-notifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data as SystemNotification[];
    },
    refetchInterval: 60000, // Refetch every minute
  });
}

export function useSystemNotificationCount() {
  return useQuery({
    queryKey: ['system-notifications-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('is_read', false);
      
      if (error) throw error;
      return count || 0;
    },
    refetchInterval: 60000,
  });
}

export function useMarkSystemNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['system-notifications-count'] });
    },
  });
}

export function useMarkAllSystemNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('is_read', false);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['system-notifications-count'] });
    },
  });
}

// Trigger check for new notifications (calls database functions)
export function useCheckSystemNotifications() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Call the database functions to check for new notifications
      await supabase.rpc('check_low_stock_notifications');
      await supabase.rpc('check_payment_due_notifications');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['system-notifications-count'] });
    },
  });
}

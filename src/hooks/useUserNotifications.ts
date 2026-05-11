import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";

export interface UserNotification {
  id: string;
  user_id: string;
  company_id: string | null;
  title: string;
  message: string;
  notification_type: 'info' | 'success' | 'warning' | 'error';
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export function useUserNotifications() {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["user-notifications", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("user_notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data as UserNotification[];
    },
    enabled: !!user?.id,
  });
}

export function useUnreadNotificationsCount() {
  const { user } = useAuthContext();

  return useQuery({
    queryKey: ["unread-notifications-count", user?.id],
    queryFn: async () => {
      if (!user?.id) return 0;

      const { count, error } = await supabase
        .from("user_notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!user?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("id", notificationId);

      if (error) throw error;
      return { id: notificationId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count", user?.id] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();

  return useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error("No user");

      const { error } = await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count", user?.id] });
    },
  });
}

export function useCreateNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notification: {
      user_id: string;
      company_id?: string | null;
      title: string;
      message: string;
      notification_type: 'info' | 'success' | 'warning' | 'error';
      link?: string | null;
    }) => {
      const { data, error } = await supabase
        .from("user_notifications")
        .insert({
          user_id: notification.user_id,
          company_id: notification.company_id || null,
          title: notification.title,
          message: notification.message,
          notification_type: notification.notification_type,
          link: notification.link || null,
          is_read: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data as UserNotification;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["user-notifications", data.user_id] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count", data.user_id] });
    },
  });
}

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { useEffect } from "react";

export interface DottoreNotification {
  id: string;
  user_id: string;
  title: string;
  message: string | null;
  notification_type: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

const DOTTORE_TYPES = [
  "dottore_pratica_status",
  "dottore_preventivo_status",
  "dottore_commissione",
];

export function useDottoreNotifications(limit = 20) {
  const { user } = useAuthContext();
  const qc = useQueryClient();

  // Realtime: invalida la query quando arrivano nuove notifiche per l'utente
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel(`dottore-notif-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_notifications", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["dottore", "notifications"] })
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, qc]);

  return useQuery({
    queryKey: ["dottore", "notifications", user?.id, limit],
    enabled: !!user?.id,
    queryFn: async (): Promise<DottoreNotification[]> => {
      const { data, error } = await supabase
        .from("user_notifications")
        .select("*")
        .eq("user_id", user!.id)
        .in("notification_type", DOTTORE_TYPES)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as DottoreNotification[];
    },
  });
}

export function useMarkDottoreNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "notifications"] }),
  });
}

export function useMarkAllDottoreNotificationsRead() {
  const { user } = useAuthContext();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!user?.id) return;
      const { error } = await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .in("notification_type", DOTTORE_TYPES)
        .eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "notifications"] }),
  });
}
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";

export type PresenceStatus = 'online' | 'busy' | 'away' | 'offline';

export interface UserPresence {
  id: string;
  user_id: string;
  status: PresenceStatus;
  status_message: string | null;
  last_seen_at: string;
  updated_at: string;
}

export function useUserPresence() {
  const queryClient = useQueryClient();

  // Update presence on mount and set up heartbeat
  useEffect(() => {
    const updatePresence = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from("user_presence")
        .upsert({
          user_id: user.id,
          status: 'online',
          last_seen_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id',
        });
    };

    updatePresence();

    // Heartbeat every 30 seconds
    const interval = setInterval(updatePresence, 30000);

    // Set offline on unmount
    const handleUnload = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("user_presence")
          .update({ status: 'offline', last_seen_at: new Date().toISOString() })
          .eq("user_id", user.id);
      }
    };

    window.addEventListener('beforeunload', handleUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleUnload);
      handleUnload();
    };
  }, []);

  // Subscribe to presence changes
  useEffect(() => {
    const channel = supabase
      .channel('user-presence')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_presence',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["user-presence"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: ["user-presence"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_presence")
        .select("*");

      if (error) throw error;
      return data as UserPresence[];
    },
  });
}

export function useUpdatePresence() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      status,
      statusMessage,
    }: {
      status: PresenceStatus;
      statusMessage?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      const { error } = await supabase
        .from("user_presence")
        .upsert({
          user_id: user.id,
          status,
          status_message: statusMessage,
          last_seen_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id',
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-presence"] });
    },
  });
}

export function usePresenceForUser(userId: string | null) {
  const { data: presenceList } = useUserPresence();
  
  if (!userId || !presenceList) return null;
  
  return presenceList.find(p => p.user_id === userId);
}

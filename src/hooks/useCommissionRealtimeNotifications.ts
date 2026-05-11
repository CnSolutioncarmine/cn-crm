import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useNotificationSound } from "@/hooks/useNotificationSound";

export function useCommissionRealtimeNotifications() {
  const queryClient = useQueryClient();
  const { playSound } = useNotificationSound({ volume: 0.4 });

  useEffect(() => {
    const channel = supabase
      .channel("commission-attachments-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "commission_attachments",
        },
        (payload) => {
          const newAttachment = payload.new as any;
          
          // Invalidate queries
          queryClient.invalidateQueries({ queryKey: ["commission-attachments", newAttachment.commission_id] });
          queryClient.invalidateQueries({ queryKey: ["commission-activity-log", newAttachment.commission_id] });
          queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
          queryClient.invalidateQueries({ queryKey: ["system-notifications-count"] });

          // Show toast + play sound
          playSound();
          toast({
            title: "📎 Nuovo documento caricato",
            description: `${newAttachment.file_name} (${newAttachment.category})`,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, playSound]);
}

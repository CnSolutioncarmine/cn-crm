import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TicketEditHistoryEntry {
  id: string;
  ticket_id: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  edited_by: string | null;
  edited_by_email: string | null;
  created_at: string;
}

export const useTicketEditHistory = (ticketId: string | null) => {
  return useQuery({
    queryKey: ["ticket_edit_history", ticketId],
    queryFn: async () => {
      if (!ticketId) return [];
      const { data, error } = await supabase
        .from("ticket_edit_history")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as TicketEditHistoryEntry[];
    },
    enabled: !!ticketId,
  });
};

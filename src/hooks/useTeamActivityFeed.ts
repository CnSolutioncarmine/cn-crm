import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TecnicoEvent {
  id: string;
  employee_id: string | null;
  event_name: string;
  event_category: string;
  ticket_id: string | null;
  metadata: Record<string, unknown> | null;
  is_online: boolean | null;
  app_version: string | null;
  created_at: string;
  employee: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
  ticket: {
    id: string;
    subject: string | null;
    ticket_number: string | null;
  } | null;
}

interface UseTeamActivityFeedOptions {
  category?: string;
  employeeId?: string;
  limit?: number;
}

export function useTeamActivityFeed(opts: UseTeamActivityFeedOptions = {}) {
  const queryClient = useQueryClient();
  const { category, employeeId, limit = 100 } = opts;

  const query = useQuery({
    queryKey: ["team-activity-feed", { category, employeeId, limit }],
    queryFn: async (): Promise<TecnicoEvent[]> => {
      let q = supabase
        .from("tecnico_app_events")
        .select(`
          id, employee_id, event_name, event_category, ticket_id, metadata, is_online, app_version, created_at,
          employee:employees!tecnico_app_events_employee_id_fkey(id, first_name, last_name),
          ticket:tickets!tecnico_app_events_ticket_id_fkey(id, subject, ticket_number)
        `)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (category) q = q.eq("event_category", category);
      if (employeeId) q = q.eq("employee_id", employeeId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as TecnicoEvent[];
    },
    staleTime: 10_000,
  });

  useEffect(() => {
    const channel = supabase
      .channel("team-activity-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "tecnico_app_events" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["team-activity-feed"] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return query;
}
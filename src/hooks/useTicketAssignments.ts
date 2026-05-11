import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface TicketAssignment {
  id: string;
  ticket_id: string;
  employee_id: string;
  role: 'primary' | 'secondary';
  created_at: string;
}

export function useTicketAssignments(ticketId?: string) {
  return useQuery({
    queryKey: ["ticket_assignments", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_assignments")
        .select("*")
        .eq("ticket_id", ticketId!);

      if (error) throw error;
      return data as TicketAssignment[];
    },
    enabled: !!ticketId,
  });
}

export function useSaveTicketAssignments() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ticketId,
      primaryEmployeeId,
      secondaryEmployeeIds,
    }: {
      ticketId: string;
      primaryEmployeeId: string;
      secondaryEmployeeIds: string[];
    }) => {
      // Delete existing assignments
      await supabase
        .from("ticket_assignments")
        .delete()
        .eq("ticket_id", ticketId);

      // Insert new assignments
      const assignments = [
        { ticket_id: ticketId, employee_id: primaryEmployeeId, role: "primary" as const },
        ...secondaryEmployeeIds.map((id) => ({
          ticket_id: ticketId,
          employee_id: id,
          role: "secondary" as const,
        })),
      ];

      const { error } = await supabase
        .from("ticket_assignments")
        .insert(assignments);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["ticket_assignments", variables.ticketId] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
    },
  });
}

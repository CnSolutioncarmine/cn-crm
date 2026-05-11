import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAuthContext } from "@/contexts/AuthContext";
import { summarizeChanges, type EditEntry } from "@/lib/ticketFieldLabels";
import { TicketEditToast } from "@/components/tecnico/TicketEditToast";
import { createElement } from "react";

const DEBOUNCE_MS = 1500;

/**
 * Watches realtime INSERTs into ticket_edit_history and notifies the
 * current technician whenever someone (other than themselves) edits one
 * of THEIR assigned tickets.
 *
 * Behavior:
 *  - in-app toast with vecchio → nuovo per ogni campo modificato
 *  - voce persistente in user_notifications
 *  - push nativo via send-push-notification (best-effort)
 *  - debounce 1.5s per ticket per aggregare modifiche multiple
 */
export function useTecnicoEditAlerts(enabled = true) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: employee } = useCurrentEmployee();
  const { user } = useAuthContext();
  const assignedTicketIds = useRef<Set<string>>(new Set());
  const buffers = useRef<Map<string, { entries: EditEntry[]; timer: number }>>(new Map());

  // Seed the assigned tickets set + keep it fresh on assignment changes.
  useQuery({
    queryKey: ["tecnico-edit-seed", employee?.id],
    enabled: !!employee?.id && enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id")
        .eq("assigned_to", employee!.id);
      assignedTicketIds.current = new Set((data ?? []).map((t: any) => t.id));
      return data;
    },
  });

  useEffect(() => {
    if (!enabled || !employee?.id || !user?.id) return;

    const flush = async (ticketId: string) => {
      const buf = buffers.current.get(ticketId);
      if (!buf || buf.entries.length === 0) {
        buffers.current.delete(ticketId);
        return;
      }
      buffers.current.delete(ticketId);

      try {
        const [changes, ticketRes] = await Promise.all([
          summarizeChanges(buf.entries),
          supabase
            .from("tickets")
            .select("ticket_number, subject")
            .eq("id", ticketId)
            .maybeSingle(),
        ]);

        if (changes.length === 0) return;

        const ticketNumber = ticketRes.data?.ticket_number ?? null;
        const ticketSubject = ticketRes.data?.subject ?? null;
        const editorEmail = buf.entries[0].edited_by_email ?? "responsabile";
        const editorName = editorEmail.split("@")[0] || "responsabile";
        const url = `/tecnico/ticket/${ticketId}`;

        // 1) In-app toast custom
        toast.custom(
          (t) =>
            createElement(TicketEditToast, {
              ticketNumber,
              ticketSubject,
              editorName,
              changes,
              onOpen: () => {
                toast.dismiss(t);
                navigate(url);
              },
              onDismiss: () => toast.dismiss(t),
            }),
          { duration: 12_000 },
        );

        // 2) Persistent notification (centro notifiche)
        const summaryText = changes
          .slice(0, 4)
          .map((c) => `${c.label}: ${c.oldDisplay} → ${c.newDisplay}`)
          .join(" · ");
        const moreText = changes.length > 4 ? ` (+${changes.length - 4} altre)` : "";

        await supabase.from("user_notifications").insert({
          user_id: user.id,
          title: `Ticket ${ticketNumber ?? ""} modificato`,
          message: `${editorName}: ${summaryText}${moreText}`,
          notification_type: "info",
          link: url,
          is_read: false,
        });

        // 3) Push nativo (best-effort)
        supabase.functions
          .invoke("send-push-notification", {
            body: {
              userId: user.id,
              title: `Ticket ${ticketNumber ?? ""} modificato`,
              body: summaryText + moreText,
              tag: `ticket-edit-${ticketId}`,
              data: {
                type: "ticket_edited",
                ticketId,
                url,
              },
            },
          })
          .catch((e) => console.warn("Edit push failed", e));

        // 4) Invalidate caches
        queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
        queryClient.invalidateQueries({ queryKey: ["technician_ticket", ticketId] });
        queryClient.invalidateQueries({ queryKey: ["ticket_edit_history", ticketId] });
        queryClient.invalidateQueries({ queryKey: ["unread-notifications-count", user.id] });
        queryClient.invalidateQueries({ queryKey: ["user-notifications", user.id] });
      } catch (e) {
        console.warn("Failed to surface ticket-edit alert", e);
      }
    };

    const channel = supabase
      .channel(`tecnico-edit-${employee.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "ticket_edit_history",
        },
        (payload) => {
          const row = payload.new as EditEntry | undefined;
          if (!row?.ticket_id) return;
          // Skip self-edits
          if (row.edited_by && row.edited_by === user.id) return;
          // Skip if not one of my assigned tickets
          if (!assignedTicketIds.current.has(row.ticket_id)) return;

          const existing = buffers.current.get(row.ticket_id);
          if (existing) {
            existing.entries.push(row);
            window.clearTimeout(existing.timer);
            existing.timer = window.setTimeout(() => flush(row.ticket_id), DEBOUNCE_MS);
          } else {
            const timer = window.setTimeout(() => flush(row.ticket_id), DEBOUNCE_MS);
            buffers.current.set(row.ticket_id, { entries: [row], timer });
          }
        },
      )
      // Keep assigned set fresh: react to assignment changes for this employee.
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "tickets",
        },
        (payload) => {
          const newRow: any = payload.new;
          const oldRow: any = payload.old;
          if (!newRow?.id) return;
          if (newRow.assigned_to === employee.id) {
            assignedTicketIds.current.add(newRow.id);
          } else if (oldRow?.assigned_to === employee.id) {
            assignedTicketIds.current.delete(newRow.id);
          }
        },
      )
      .subscribe();

    return () => {
      // Clear any pending buffers
      buffers.current.forEach((b) => window.clearTimeout(b.timer));
      buffers.current.clear();
      supabase.removeChannel(channel);
    };
  }, [employee?.id, user?.id, enabled, navigate, queryClient]);
}
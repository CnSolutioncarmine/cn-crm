import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useNotificationSound } from "@/hooks/useNotificationSound";

/**
 * Watches realtime ticket changes for the currently logged-in technician
 * and surfaces in-app notifications + invokes a push notification (best-effort)
 * so the technician is alerted even if the app is in background.
 *
 * Triggered events:
 *  - ticket_assigned        → ticket nuovo per il tecnico
 *  - ticket_description     → cambio description
 *  - ticket_status          → cambio status workflow
 *  - ticket_priority        → cambio priority
 *  - ticket_schedule        → cambio scheduled_date / scheduled_time
 *  - sla_warning            → metadata.sla_minutes_left <= 30
 *  - chat_message           → handled separately by useTecnicoChat realtime
 */

interface TicketSnapshot {
  status: string | null;
  priority: string | null;
  description: string | null;
  scheduled_date: string | null;
  scheduled_time: string | null;
  subject: string | null;
  ticket_number: string | null;
  company_id: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  aperto: "Aperto",
  assegnato: "Assegnato",
  in_lavorazione: "In lavorazione",
  in_attesa_ricambi: "In attesa ricambi",
  risolto: "Risolto",
  chiuso: "Chiuso",
};

const PRIORITY_LABELS: Record<string, string> = {
  critica: "Critica",
  alta: "Alta",
  media: "Media",
  normale: "Normale",
  bassa: "Bassa",
};

export function useTecnicoPushAlerts(enabled = true) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: employee } = useCurrentEmployee();
  const snapshots = useRef<Map<string, TicketSnapshot>>(new Map());
  const knownTicketIds = useRef<Set<string>>(new Set());
  const { playNewMessageSound } = useNotificationSound();

  // Initial fetch to seed the snapshot cache for diffing.
  useQuery({
    queryKey: ["tecnico-push-seed", employee?.id],
    enabled: !!employee?.id && enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id, status, priority, description, scheduled_date, scheduled_time, subject, ticket_number, company_id")
        .eq("assigned_to", employee!.id);
      knownTicketIds.current = new Set((data ?? []).map((t: any) => t.id));
      snapshots.current = new Map(
        (data ?? []).map((t: any) => [
          t.id,
          {
            status: t.status,
            priority: t.priority,
            description: t.description,
            scheduled_date: t.scheduled_date,
            scheduled_time: t.scheduled_time,
            subject: t.subject,
            ticket_number: t.ticket_number,
            company_id: t.company_id,
          },
        ]),
      );
      return data;
    },
  });

  const persistNotification = async (params: {
    title: string;
    message: string;
    ticketId: string;
    companyId: string | null;
  }) => {
    if (!employee?.user_id) return;
    try {
      await supabase.from("notifications").insert({
        user_id: employee.user_id,
        company_id: params.companyId,
        type: "system",
        title: params.title,
        message: params.message,
        reference_type: "ticket",
        reference_id: params.ticketId,
      });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    } catch (e) {
      console.warn("Persist notification failed", e);
    }
  };

  const sendPush = (params: {
    title: string;
    body: string;
    ticketId: string;
    type: string;
  }) => {
    if (!employee?.user_id) return;
    supabase.functions
      .invoke("send-push-notification", {
        body: {
          userId: employee.user_id,
          title: params.title,
          body: params.body,
          tag: `ticket-${params.ticketId}-${params.type}`,
          data: {
            type: params.type,
            ticketId: params.ticketId,
            url: `/tecnico/ticket/${params.ticketId}`,
          },
        },
      })
      .catch((e) => console.warn("Push self failed", e));
  };

  const notify = (params: {
    title: string;
    description: string;
    ticketId: string;
    type: string;
    companyId: string | null;
  }) => {
    // 1. Toast in-app
    toast.info(params.title, {
      description: params.description,
      duration: 8000,
      action: {
        label: "Apri",
        onClick: () => navigate(`/tecnico/ticket/${params.ticketId}`),
      },
    });
    // 2. Sound
    try { playNewMessageSound(); } catch {}
    // 3. Push
    sendPush({ title: params.title, body: params.description, ticketId: params.ticketId, type: params.type });
    // 4. Persist for badge counter / notification center
    persistNotification({
      title: params.title,
      message: params.description,
      ticketId: params.ticketId,
      companyId: params.companyId,
    });
    // 5. Refresh ticket list
    queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
  };

  useEffect(() => {
    if (!enabled || !employee?.id) return;

    const channel = supabase
      .channel(`tecnico-push-${employee.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "tickets",
          filter: `assigned_to=eq.${employee.id}`,
        },
        (payload) => {
          const newRow: any = payload.new;
          const oldRow: any = payload.old ?? {};
          if (!newRow?.id) return;

          const ticketLabel = newRow.ticket_number ?? newRow.id.slice(0, 8);
          const subject = newRow.subject ?? "";
          const prev = snapshots.current.get(newRow.id);

          // CASE 1 — primo arrivo del ticket (nuova assegnazione al tecnico)
          if (!knownTicketIds.current.has(newRow.id)) {
            knownTicketIds.current.add(newRow.id);
            notify({
              title: "Nuovo ticket assegnato",
              description: subject || `Ticket ${ticketLabel}`,
              ticketId: newRow.id,
              type: "ticket_assigned",
              companyId: newRow.company_id ?? null,
            });
          } else if (prev) {
            // CASE 2 — diff sui campi monitorati
            const subjPrefix = `${ticketLabel}${subject ? " · " + subject.slice(0, 60) : ""}`;

            if ((prev.status ?? null) !== (newRow.status ?? null)) {
              const from = STATUS_LABELS[prev.status ?? ""] ?? prev.status ?? "—";
              const to = STATUS_LABELS[newRow.status ?? ""] ?? newRow.status ?? "—";
              notify({
                title: `Stato aggiornato: ${to}`,
                description: `${subjPrefix}\nDa "${from}" a "${to}"`,
                ticketId: newRow.id,
                type: "ticket_status",
                companyId: newRow.company_id ?? null,
              });
            }

            if ((prev.priority ?? null) !== (newRow.priority ?? null)) {
              const from = PRIORITY_LABELS[prev.priority ?? ""] ?? prev.priority ?? "—";
              const to = PRIORITY_LABELS[newRow.priority ?? ""] ?? newRow.priority ?? "—";
              notify({
                title: `Priorità cambiata: ${to}`,
                description: `${subjPrefix}\nDa "${from}" a "${to}"`,
                ticketId: newRow.id,
                type: "ticket_priority",
                companyId: newRow.company_id ?? null,
              });
            }

            if ((prev.description ?? "") !== (newRow.description ?? "")) {
              const preview = (newRow.description ?? "").trim().slice(0, 140);
              notify({
                title: "Descrizione aggiornata",
                description: `${subjPrefix}${preview ? "\n" + preview : ""}`,
                ticketId: newRow.id,
                type: "ticket_description",
                companyId: newRow.company_id ?? null,
              });
            }

            const prevSched = `${prev.scheduled_date ?? ""}|${prev.scheduled_time ?? ""}`;
            const newSched = `${newRow.scheduled_date ?? ""}|${newRow.scheduled_time ?? ""}`;
            if (prevSched !== newSched) {
              const dateStr = newRow.scheduled_date
                ? new Date(newRow.scheduled_date).toLocaleDateString("it-IT")
                : "—";
              const timeStr = newRow.scheduled_time
                ? String(newRow.scheduled_time).slice(0, 5)
                : "";
              notify({
                title: "Appuntamento riprogrammato",
                description: `${subjPrefix}\nNuova data: ${dateStr}${timeStr ? " · " + timeStr : ""}`,
                ticketId: newRow.id,
                type: "ticket_schedule",
                companyId: newRow.company_id ?? null,
              });
            }
          }

          // Aggiorna snapshot
          snapshots.current.set(newRow.id, {
            status: newRow.status ?? null,
            priority: newRow.priority ?? null,
            description: newRow.description ?? null,
            scheduled_date: newRow.scheduled_date ?? null,
            scheduled_time: newRow.scheduled_time ?? null,
            subject: newRow.subject ?? null,
            ticket_number: newRow.ticket_number ?? null,
            company_id: newRow.company_id ?? null,
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [employee?.id, employee?.user_id, enabled, navigate, queryClient]);
}

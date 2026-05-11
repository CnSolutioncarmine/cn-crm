import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { differenceInHours } from "date-fns";

export interface SmartNotification {
  id: string;
  type: "idle_tech" | "reopened" | "sla_breach" | "forfait_pending";
  title: string;
  message: string;
  severity: "high" | "medium" | "low";
  ticketId?: string;
  employeeName?: string;
}

export function useSmartNotifications() {
  const { data: employee } = useCurrentEmployee();
  const companyId = employee?.company_id;

  return useQuery({
    queryKey: ["smart_notifications", companyId],
    queryFn: async (): Promise<SmartNotification[]> => {
      if (!companyId) return [];
      const alerts: SmartNotification[] = [];

      // 1. Idle technicians (active sessions > 3h without update)
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
      const { data: idleSessions } = await supabase
        .from("intervention_sessions")
        .select("id, employee_id, started_at, updated_at, ticket:tickets(id, subject), employee:employees!employee_id(first_name, last_name)")
        .eq("company_id", companyId)
        .eq("status", "in_progress")
        .lt("updated_at", threeHoursAgo);

      idleSessions?.forEach((s: any) => {
        const hours = differenceInHours(new Date(), new Date(s.updated_at));
        alerts.push({
          id: `idle_${s.id}`,
          type: "idle_tech",
          title: "Tecnico fermo",
          message: `${s.employee?.first_name} ${s.employee?.last_name} su "${s.ticket?.subject}" da ${hours}h senza aggiornamenti`,
          severity: hours > 5 ? "high" : "medium",
          ticketId: s.ticket?.id,
          employeeName: `${s.employee?.first_name} ${s.employee?.last_name}`,
        });
      });

      // 2. Reopened tickets (last 24h)
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: reopened } = await supabase
        .from("ticket_activity_log")
        .select("id, ticket_id, created_at, metadata, ticket:tickets(subject)")
        .eq("action", "reopened")
        .gte("created_at", oneDayAgo)
        .limit(10);

      reopened?.forEach((r: any) => {
        alerts.push({
          id: `reopened_${r.id}`,
          type: "reopened",
          title: "Ticket riaperto",
          message: `"${r.ticket?.subject}" è stato riaperto`,
          severity: "medium",
          ticketId: r.ticket_id,
        });
      });

      // 3. SLA breaches
      const { data: slaBreached } = await supabase
        .from("tickets")
        .select("id, subject, sla_due_at")
        .eq("company_id", companyId)
        .not("sla_due_at", "is", null)
        .lt("sla_due_at", new Date().toISOString())
        .not("status", "in", '("chiuso","risolto")')
        .limit(10);

      slaBreached?.forEach((t: any) => {
        alerts.push({
          id: `sla_${t.id}`,
          type: "sla_breach",
          title: "SLA superato",
          message: `"${t.subject}" ha superato lo SLA`,
          severity: "high",
          ticketId: t.id,
        });
      });

      // 4. Forfait pending confirmation
      const { data: forfaitPending } = await supabase
        .from("tickets")
        .select("id, subject")
        .eq("company_id", companyId)
        .eq("is_forfait", true)
        .eq("status", "chiuso")
        .eq("billing_status", "da_fatturare")
        .limit(10);

      forfaitPending?.forEach((t: any) => {
        alerts.push({
          id: `forfait_${t.id}`,
          type: "forfait_pending",
          title: "Forfait da confermare",
          message: `"${t.subject}" — forfait in attesa di fatturazione`,
          severity: "low",
          ticketId: t.id,
        });
      });

      return alerts.sort((a, b) => {
        const sev = { high: 0, medium: 1, low: 2 };
        return sev[a.severity] - sev[b.severity];
      });
    },
    enabled: !!companyId,
    refetchInterval: 5 * 60 * 1000, // 5 minutes
  });
}

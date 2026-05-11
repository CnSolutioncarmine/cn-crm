import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { subDays, format, startOfDay, endOfDay } from "date-fns";

export interface TicketTrendData {
  date: string;
  opened: number;
  closed: number;
  fermoMacchina: number;
}

export interface TicketStats {
  totalOpen: number;
  totalClosed: number;
  avgResolutionTime: number;
  slaCompliance: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byType: Record<string, number>;
  byTechnician: Array<{ name: string; count: number; avgTime: number }>;
}

export function useTicketTrends(days: number = 30) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ticket-trends", currentCompany?.id, days],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const startDate = startOfDay(subDays(new Date(), days));
      const endDate = endOfDay(new Date());

      // Get all tickets in the date range
      const { data: tickets, error } = await supabase
        .from("tickets")
        .select("id, status, priority, opened_at, closed_at")
        .eq("company_id", currentCompany.id)
        .gte("opened_at", startDate.toISOString());

      if (error) throw error;

      // Group by date
      const trendMap = new Map<string, TicketTrendData>();

      // Initialize all days
      for (let i = 0; i <= days; i++) {
        const date = format(subDays(new Date(), days - i), "yyyy-MM-dd");
        trendMap.set(date, { date, opened: 0, closed: 0, fermoMacchina: 0 });
      }

      // Count tickets
      tickets?.forEach((ticket) => {
        const openedDate = format(new Date(ticket.opened_at), "yyyy-MM-dd");
        const trend = trendMap.get(openedDate);
        if (trend) {
          trend.opened++;
          if (ticket.priority === "fermo_macchina") {
            trend.fermoMacchina++;
          }
        }

        if (ticket.closed_at) {
          const closedDate = format(new Date(ticket.closed_at), "yyyy-MM-dd");
          const closedTrend = trendMap.get(closedDate);
          if (closedTrend) {
            closedTrend.closed++;
          }
        }
      });

      return Array.from(trendMap.values());
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTicketAdvancedStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ticket-advanced-stats", currentCompany?.id],
    queryFn: async (): Promise<TicketStats> => {
      if (!currentCompany?.id) {
        return {
          totalOpen: 0,
          totalClosed: 0,
          avgResolutionTime: 0,
          slaCompliance: 0,
          byStatus: {},
          byPriority: {},
          byType: {},
          byTechnician: [],
        };
      }

      const { data: tickets, error } = await supabase
        .from("tickets")
        .select(`
          id, 
          status, 
          priority, 
          ticket_type,
          opened_at, 
          closed_at,
          sla_due_at,
          assigned_to,
          assignee:employees!tickets_assigned_to_fkey(first_name, last_name)
        `)
        .eq("company_id", currentCompany.id);

      if (error) throw error;

      const byStatus: Record<string, number> = {};
      const byPriority: Record<string, number> = {};
      const byType: Record<string, number> = {};
      const technicianMap = new Map<string, { name: string; count: number; totalTime: number }>();

      let totalOpen = 0;
      let totalClosed = 0;
      let totalResolutionTime = 0;
      let closedWithTime = 0;
      let slaMetCount = 0;
      let slaApplicable = 0;

      tickets?.forEach((ticket) => {
        // Count by status
        byStatus[ticket.status] = (byStatus[ticket.status] || 0) + 1;
        byPriority[ticket.priority] = (byPriority[ticket.priority] || 0) + 1;
        byType[ticket.ticket_type] = (byType[ticket.ticket_type] || 0) + 1;

        if (["chiuso", "risolto"].includes(ticket.status)) {
          totalClosed++;
          if (ticket.opened_at && ticket.closed_at) {
            const resolutionTime = new Date(ticket.closed_at).getTime() - new Date(ticket.opened_at).getTime();
            totalResolutionTime += resolutionTime;
            closedWithTime++;
          }
          // SLA compliance
          if (ticket.sla_due_at) {
            slaApplicable++;
            if (ticket.closed_at && new Date(ticket.closed_at) <= new Date(ticket.sla_due_at)) {
              slaMetCount++;
            }
          }
        } else {
          totalOpen++;
        }

        // By technician
        if (ticket.assigned_to && ticket.assignee) {
          const techName = `${ticket.assignee.first_name} ${ticket.assignee.last_name}`;
          const existing = technicianMap.get(ticket.assigned_to) || { name: techName, count: 0, totalTime: 0 };
          existing.count++;
          if (ticket.closed_at && ticket.opened_at) {
            existing.totalTime += new Date(ticket.closed_at).getTime() - new Date(ticket.opened_at).getTime();
          }
          technicianMap.set(ticket.assigned_to, existing);
        }
      });

      const byTechnician = Array.from(technicianMap.values())
        .map((t) => ({
          name: t.name,
          count: t.count,
          avgTime: t.count > 0 ? t.totalTime / t.count / (1000 * 60 * 60) : 0, // hours
        }))
        .sort((a, b) => b.count - a.count);

      return {
        totalOpen,
        totalClosed,
        avgResolutionTime: closedWithTime > 0 ? totalResolutionTime / closedWithTime / (1000 * 60 * 60) : 0, // hours
        slaCompliance: slaApplicable > 0 ? (slaMetCount / slaApplicable) * 100 : 100,
        byStatus,
        byPriority,
        byType,
        byTechnician,
      };
    },
    enabled: !!currentCompany?.id,
  });
}

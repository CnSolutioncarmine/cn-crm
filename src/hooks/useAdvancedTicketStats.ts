import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { startOfMonth, endOfMonth, subMonths, format, differenceInMinutes, differenceInHours } from "date-fns";

export interface TicketKPIs {
  mttr: number;
  mttrTrend: number;
  firstFixRate: number;
  firstFixRateTrend: number;
  avgCostPerTicket: number;
  avgCostTrend: number;
  ticketsPerMachine: number;
  ticketsPerMachineTrend: number;
  totalTickets: number;
  closedTickets: number;
  slaBreachedCount: number;
  slaCompliance: number;
}

export interface ClientProfitabilityData {
  clientId: string;
  clientName: string;
  contractRevenue: number;
  ticketCost: number;
  materialsCost: number;
  laborCost: number;
  netProfit: number;
  profitMargin: number;
  ticketCount: number;
  avgResolutionHours: number;
  trend: 'up' | 'down' | 'stable';
}

export interface MachineHealthData {
  machineId: string;
  machineSerial: string;
  machineBrand: string;
  machineModel: string;
  clientName: string;
  ticketCount: number;
  avgMttrHours: number;
  totalDowntimeHours: number;
  totalCost: number;
  recurringIssues: string[];
  healthScore: number;
  trend: 'improving' | 'declining' | 'stable';
}

export interface TechnicianPerformanceData {
  technicianId: string;
  technicianName: string;
  ticketsAssigned: number;
  ticketsClosed: number;
  avgResolutionHours: number;
  firstFixRate: number;
  slaCompliance: number;
  customerSatisfaction: number;
  trend: 'up' | 'down' | 'stable';
}

export interface MonthlyTrend {
  month: string;
  mttr: number;
  firstFixRate: number;
  avgCost: number;
  ticketCount: number;
}

export function useTicketKPIs(startDate?: Date, endDate?: Date) {
  const { currentCompany } = useCompanyContext();
  const now = new Date();
  const start = startDate || startOfMonth(now);
  const end = endDate || endOfMonth(now);
  const prevStart = subMonths(start, 1);
  const prevEnd = subMonths(end, 1);

  return useQuery({
    queryKey: ["ticket-kpis", currentCompany?.id, start.toISOString(), end.toISOString()],
    queryFn: async (): Promise<TicketKPIs> => {
      if (!currentCompany?.id) throw new Error("No company selected");

      const { data: currentTickets } = await supabase
        .from("tickets")
        .select("id, created_at, closed_at, status, first_response_at, sla_breached, machine_id")
        .eq("company_id", currentCompany.id)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString());

      const { data: prevTickets } = await supabase
        .from("tickets")
        .select("id, created_at, closed_at, status, first_response_at, sla_breached")
        .eq("company_id", currentCompany.id)
        .gte("created_at", prevStart.toISOString())
        .lte("created_at", prevEnd.toISOString());

      const { data: laborData } = await supabase
        .from("ticket_labor")
        .select("ticket_id, duration_minutes, hourly_rate")
        .in("ticket_id", (currentTickets || []).map(t => t.id));

      const { data: materialsData } = await supabase
        .from("ticket_materials")
        .select("ticket_id, quantity, unit_cost")
        .in("ticket_id", (currentTickets || []).map(t => t.id));

      const { count: machineCount } = await supabase
        .from("machines")
        .select("id", { count: "exact", head: true })
        .eq("company_id", currentCompany.id);

      const closedTickets = (currentTickets || []).filter(t => t.status === "chiuso" && t.closed_at);
      const totalTickets = currentTickets?.length || 0;

      let currentMttr = 0;
      if (closedTickets.length > 0) {
        const totalResolutionMinutes = closedTickets.reduce((sum, ticket) => {
          return sum + differenceInMinutes(new Date(ticket.closed_at!), new Date(ticket.created_at));
        }, 0);
        currentMttr = totalResolutionMinutes / closedTickets.length / 60;
      }

      const firstFixCount = closedTickets.filter(t => {
        return differenceInHours(new Date(t.closed_at!), new Date(t.created_at)) <= 24;
      }).length;
      const firstFixRate = closedTickets.length > 0 ? (firstFixCount / closedTickets.length) * 100 : 0;

      const laborCosts = (laborData || []).reduce((sum, l) => sum + ((l.duration_minutes || 0) / 60) * (l.hourly_rate || 35), 0);
      const materialsCosts = (materialsData || []).reduce((sum, m) => sum + (m.quantity || 0) * (m.unit_cost || 0), 0);
      const totalCost = laborCosts + materialsCosts;
      const avgCostPerTicket = totalTickets > 0 ? totalCost / totalTickets : 0;

      const ticketsPerMachine = machineCount && machineCount > 0 ? totalTickets / machineCount : 0;
      const slaBreachedCount = (currentTickets || []).filter(t => t.sla_breached).length;
      const slaCompliance = totalTickets > 0 ? ((totalTickets - slaBreachedCount) / totalTickets) * 100 : 100;

      const prevClosedTickets = (prevTickets || []).filter(t => t.status === "chiuso" && t.closed_at);
      let prevMttr = 0;
      if (prevClosedTickets.length > 0) {
        const prevTotalMinutes = prevClosedTickets.reduce((sum, ticket) => {
          return sum + differenceInMinutes(new Date(ticket.closed_at!), new Date(ticket.created_at));
        }, 0);
        prevMttr = prevTotalMinutes / prevClosedTickets.length / 60;
      }

      const mttrTrend = prevMttr > 0 ? ((currentMttr - prevMttr) / prevMttr) * 100 : 0;

      return {
        mttr: Math.round(currentMttr * 10) / 10,
        mttrTrend: Math.round(mttrTrend * 10) / 10,
        firstFixRate: Math.round(firstFixRate * 10) / 10,
        firstFixRateTrend: 0,
        avgCostPerTicket: Math.round(avgCostPerTicket * 100) / 100,
        avgCostTrend: 0,
        ticketsPerMachine: Math.round(ticketsPerMachine * 100) / 100,
        ticketsPerMachineTrend: 0,
        totalTickets,
        closedTickets: closedTickets.length,
        slaBreachedCount,
        slaCompliance: Math.round(slaCompliance * 10) / 10,
      };
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTicketTrends(months: number = 6) {
  const { currentCompany } = useCompanyContext();
  const now = new Date();

  return useQuery({
    queryKey: ["ticket-trends", currentCompany?.id, months],
    queryFn: async (): Promise<MonthlyTrend[]> => {
      if (!currentCompany?.id) return [];
      const trends: MonthlyTrend[] = [];

      for (let i = months - 1; i >= 0; i--) {
        const monthStart = startOfMonth(subMonths(now, i));
        const monthEnd = endOfMonth(subMonths(now, i));

        const { data: tickets } = await supabase
          .from("tickets")
          .select("id, created_at, closed_at, status")
          .eq("company_id", currentCompany.id)
          .gte("created_at", monthStart.toISOString())
          .lte("created_at", monthEnd.toISOString());

        const closed = (tickets || []).filter(t => t.status === "chiuso" && t.closed_at);
        let mttr = 0;
        if (closed.length > 0) {
          const totalMinutes = closed.reduce((sum, t) => {
            return sum + differenceInMinutes(new Date(t.closed_at!), new Date(t.created_at));
          }, 0);
          mttr = totalMinutes / closed.length / 60;
        }

        const firstFix = closed.filter(t => 
          differenceInHours(new Date(t.closed_at!), new Date(t.created_at)) <= 24
        ).length;

        trends.push({
          month: format(monthStart, "MMM yyyy"),
          mttr: Math.round(mttr * 10) / 10,
          firstFixRate: closed.length > 0 ? Math.round((firstFix / closed.length) * 100) : 0,
          avgCost: 0,
          ticketCount: tickets?.length || 0,
        });
      }
      return trends;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useClientProfitability() {
  const { currentCompany } = useCompanyContext();
  const now = new Date();
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);

  return useQuery({
    queryKey: ["client-profitability", currentCompany?.id],
    queryFn: async (): Promise<ClientProfitabilityData[]> => {
      if (!currentCompany?.id) return [];

      const { data: clients } = await supabase
        .from("clients")
        .select("id, company_name")
        .eq("company_id", currentCompany.id)
        .eq("status", "attivo");

      if (!clients) return [];
      const results: ClientProfitabilityData[] = [];

      for (const client of clients) {
        const { data: contracts } = await supabase
          .from("contracts")
          .select("monthly_fee")
          .eq("client_id", client.id)
          .eq("status", "attivo");

        const contractRevenue = (contracts || []).reduce((sum, c) => sum + (c.monthly_fee || 0), 0);

        const { data: tickets } = await supabase
          .from("tickets")
          .select("id, created_at, closed_at")
          .eq("client_id", client.id)
          .gte("created_at", monthStart.toISOString())
          .lte("created_at", monthEnd.toISOString());

        const ticketIds = (tickets || []).map(t => t.id);
        const dummyId = '00000000-0000-0000-0000-000000000000';

        const { data: labor } = await supabase
          .from("ticket_labor")
          .select("duration_minutes, hourly_rate")
          .in("ticket_id", ticketIds.length > 0 ? ticketIds : [dummyId]);

        const laborCost = (labor || []).reduce((sum, l) => sum + ((l.duration_minutes || 0) / 60) * (l.hourly_rate || 35), 0);

        const { data: materials } = await supabase
          .from("ticket_materials")
          .select("quantity, unit_cost")
          .in("ticket_id", ticketIds.length > 0 ? ticketIds : [dummyId]);

        const materialsCost = (materials || []).reduce((sum, m) => sum + (m.quantity || 0) * (m.unit_cost || 0), 0);
        const ticketCost = laborCost + materialsCost;
        const netProfit = contractRevenue - ticketCost;
        const profitMargin = contractRevenue > 0 ? (netProfit / contractRevenue) * 100 : 0;

        const closedTickets = (tickets || []).filter(t => t.closed_at);
        let avgResolutionHours = 0;
        if (closedTickets.length > 0) {
          const totalHours = closedTickets.reduce((sum, t) => 
            sum + differenceInHours(new Date(t.closed_at!), new Date(t.created_at)), 0);
          avgResolutionHours = totalHours / closedTickets.length;
        }

        results.push({
          clientId: client.id,
          clientName: client.company_name,
          contractRevenue,
          ticketCost,
          materialsCost,
          laborCost,
          netProfit,
          profitMargin: Math.round(profitMargin * 10) / 10,
          ticketCount: tickets?.length || 0,
          avgResolutionHours: Math.round(avgResolutionHours * 10) / 10,
          trend: netProfit > 0 ? 'up' : netProfit < 0 ? 'down' : 'stable',
        });
      }
      return results.sort((a, b) => b.netProfit - a.netProfit);
    },
    enabled: !!currentCompany?.id,
  });
}

export function useMachineHealth(limit: number = 10) {
  const { currentCompany } = useCompanyContext();
  const threeMonthsAgo = subMonths(new Date(), 3);

  return useQuery({
    queryKey: ["machine-health", currentCompany?.id, limit],
    queryFn: async (): Promise<MachineHealthData[]> => {
      if (!currentCompany?.id) return [];

      const { data: machines } = await supabase
        .from("machines")
        .select("id, serial_number, brand, model, client:clients(company_name)")
        .eq("company_id", currentCompany.id);

      if (!machines) return [];
      const results: MachineHealthData[] = [];

      for (const machine of machines) {
        const { data: tickets } = await supabase
          .from("tickets")
          .select("id, created_at, closed_at, ticket_type, description")
          .eq("machine_id", machine.id)
          .gte("created_at", threeMonthsAgo.toISOString());

        const ticketCount = tickets?.length || 0;
        if (ticketCount === 0) continue;

        const closedTickets = (tickets || []).filter(t => t.closed_at);
        let avgMttrHours = 0;
        let totalDowntimeHours = 0;
        if (closedTickets.length > 0) {
          totalDowntimeHours = closedTickets.reduce((sum, t) => 
            sum + differenceInHours(new Date(t.closed_at!), new Date(t.created_at)), 0);
          avgMttrHours = totalDowntimeHours / closedTickets.length;
        }

        const ticketIds = (tickets || []).map(t => t.id);
        const { data: labor } = await supabase.from("ticket_labor").select("duration_minutes, hourly_rate").in("ticket_id", ticketIds);
        const { data: materials } = await supabase.from("ticket_materials").select("quantity, unit_cost").in("ticket_id", ticketIds);

        const laborCost = (labor || []).reduce((sum, l) => sum + ((l.duration_minutes || 0) / 60) * (l.hourly_rate || 35), 0);
        const materialsCost = (materials || []).reduce((sum, m) => sum + (m.quantity || 0) * (m.unit_cost || 0), 0);
        const totalCost = laborCost + materialsCost;

        const issueTypes = (tickets || []).map(t => t.ticket_type).filter(Boolean);
        const issueCount: Record<string, number> = {};
        issueTypes.forEach(type => { issueCount[type!] = (issueCount[type!] || 0) + 1; });
        const recurringIssues = Object.entries(issueCount).filter(([_, count]) => count >= 2).map(([type]) => type);

        const baseScore = 100;
        const ticketPenalty = Math.min(ticketCount * 5, 40);
        const mttrPenalty = Math.min(avgMttrHours, 30);
        const recurringPenalty = recurringIssues.length * 10;
        const healthScore = Math.max(0, baseScore - ticketPenalty - mttrPenalty - recurringPenalty);

        results.push({
          machineId: machine.id,
          machineSerial: machine.serial_number || "N/A",
          machineBrand: machine.brand || "N/A",
          machineModel: machine.model || "N/A",
          clientName: (machine.client as any)?.company_name || "N/A",
          ticketCount,
          avgMttrHours: Math.round(avgMttrHours * 10) / 10,
          totalDowntimeHours: Math.round(totalDowntimeHours * 10) / 10,
          totalCost: Math.round(totalCost * 100) / 100,
          recurringIssues,
          healthScore: Math.round(healthScore),
          trend: healthScore >= 70 ? 'stable' : 'declining',
        });
      }
      return results.sort((a, b) => b.ticketCount - a.ticketCount).slice(0, limit);
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTechnicianPerformance() {
  const { currentCompany } = useCompanyContext();
  const monthStart = startOfMonth(new Date());

  return useQuery({
    queryKey: ["technician-performance", currentCompany?.id],
    queryFn: async (): Promise<TechnicianPerformanceData[]> => {
      if (!currentCompany?.id) return [];

      const { data: employees } = await supabase
        .from("employees")
        .select("id, first_name, last_name")
        .eq("company_id", currentCompany.id)
        .eq("department", "Tecnico");

      if (!employees) return [];
      const results: TechnicianPerformanceData[] = [];

      for (const emp of employees) {
        const { data: tickets } = await supabase
          .from("tickets")
          .select("id, created_at, closed_at, status, sla_breached")
          .eq("assigned_to", emp.id)
          .gte("created_at", monthStart.toISOString());

        const ticketsAssigned = tickets?.length || 0;
        const ticketsClosed = (tickets || []).filter(t => t.status === "chiuso").length;

        const closedTickets = (tickets || []).filter(t => t.closed_at);
        let avgResolutionHours = 0;
        if (closedTickets.length > 0) {
          const totalHours = closedTickets.reduce((sum, t) => 
            sum + differenceInHours(new Date(t.closed_at!), new Date(t.created_at)), 0);
          avgResolutionHours = totalHours / closedTickets.length;
        }

        const firstFix = closedTickets.filter(t => 
          differenceInHours(new Date(t.closed_at!), new Date(t.created_at)) <= 24
        ).length;
        const firstFixRate = closedTickets.length > 0 ? (firstFix / closedTickets.length) * 100 : 0;

        const slaBreach = (tickets || []).filter(t => t.sla_breached).length;
        const slaCompliance = ticketsAssigned > 0 ? ((ticketsAssigned - slaBreach) / ticketsAssigned) * 100 : 100;

        const { data: feedback } = await supabase
          .from("ticket_feedback")
          .select("overall_rating")
          .in("ticket_id", (tickets || []).map(t => t.id));

        const avgRating = feedback && feedback.length > 0
          ? feedback.reduce((sum, f) => sum + (f.overall_rating || 0), 0) / feedback.length
          : 0;

        results.push({
          technicianId: emp.id,
          technicianName: `${emp.first_name} ${emp.last_name}`,
          ticketsAssigned,
          ticketsClosed,
          avgResolutionHours: Math.round(avgResolutionHours * 10) / 10,
          firstFixRate: Math.round(firstFixRate * 10) / 10,
          slaCompliance: Math.round(slaCompliance * 10) / 10,
          customerSatisfaction: Math.round(avgRating * 10) / 10,
          trend: slaCompliance >= 90 ? 'up' : slaCompliance >= 70 ? 'stable' : 'down',
        });
      }
      return results.sort((a, b) => b.ticketsClosed - a.ticketsClosed);
    },
    enabled: !!currentCompany?.id,
  });
}

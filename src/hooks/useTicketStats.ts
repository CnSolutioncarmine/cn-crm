import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { startOfMonth, endOfMonth, subMonths, format, differenceInMinutes, differenceInHours } from 'date-fns';

export interface TicketStats {
  // Volume
  totalOpen: number;
  totalClosed: number;
  totalToday: number;
  totalThisWeek: number;
  totalThisMonth: number;
  
  // SLA
  slaCompliance: number; // Percentage
  slaPending: number;
  slaBreached: number;
  avgResponseTime: number; // minutes
  avgResolutionTime: number; // minutes
  
  // Priority breakdown
  byPriority: {
    bassa: number;
    normale: number;
    alta: number;
    fermo_macchina: number;
  };
  
  // Status breakdown
  byStatus: {
    aperto: number;
    assegnato: number;
    in_lavorazione: number;
    in_attesa_ricambi: number;
    risolto: number;
    chiuso: number;
  };
  
  // Channel breakdown
  byChannel: Record<string, number>;
  
  // Trend
  openingTrend: { date: string; count: number }[];
  closingTrend: { date: string; count: number }[];
}

export function useTicketStats(dateRange?: { from: Date; to: Date }) {
  const { currentCompany } = useCompanyContext();
  
  const from = dateRange?.from || startOfMonth(new Date());
  const to = dateRange?.to || endOfMonth(new Date());
  
  return useQuery({
    queryKey: ['ticket-stats', currentCompany?.id, from.toISOString(), to.toISOString()],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      
      // Fetch all tickets for the period
      const { data: tickets, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('company_id', currentCompany.id);
      
      if (error) throw error;
      
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(todayStart);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const monthStart = startOfMonth(now);
      
      // Calculate stats
      const openStatuses = ['aperto', 'assegnato', 'in_lavorazione', 'in_attesa_ricambi'];
      const closedStatuses = ['risolto', 'chiuso'];
      
      const openTickets = tickets.filter(t => openStatuses.includes(t.status));
      const closedTickets = tickets.filter(t => closedStatuses.includes(t.status));
      
      // SLA calculations
      const ticketsWithSLA = tickets.filter(t => t.sla_due_at);
      const slaBreached = tickets.filter(t => t.sla_breached === true).length;
      const slaCompliance = ticketsWithSLA.length > 0 
        ? ((ticketsWithSLA.length - slaBreached) / ticketsWithSLA.length) * 100 
        : 100;
      
      // Response time (first_response_at - created_at)
      const ticketsWithResponse = tickets.filter(t => t.first_response_at);
      const avgResponseTime = ticketsWithResponse.length > 0
        ? ticketsWithResponse.reduce((sum, t) => {
            return sum + differenceInMinutes(new Date(t.first_response_at!), new Date(t.created_at));
          }, 0) / ticketsWithResponse.length
        : 0;
      
      // Resolution time (resolved_at - created_at)
      const resolvedTickets = tickets.filter(t => t.resolved_at);
      const avgResolutionTime = resolvedTickets.length > 0
        ? resolvedTickets.reduce((sum, t) => {
            return sum + differenceInMinutes(new Date(t.resolved_at!), new Date(t.created_at));
          }, 0) / resolvedTickets.length
        : 0;
      
      // Priority breakdown
      const byPriority = {
        bassa: tickets.filter(t => t.priority === 'bassa' && openStatuses.includes(t.status)).length,
        normale: tickets.filter(t => t.priority === 'normale' && openStatuses.includes(t.status)).length,
        alta: tickets.filter(t => t.priority === 'alta' && openStatuses.includes(t.status)).length,
        fermo_macchina: tickets.filter(t => t.priority === 'fermo_macchina' && openStatuses.includes(t.status)).length,
      };
      
      // Status breakdown
      const byStatus = {
        aperto: tickets.filter(t => t.status === 'aperto').length,
        assegnato: tickets.filter(t => t.status === 'assegnato').length,
        in_lavorazione: tickets.filter(t => t.status === 'in_lavorazione').length,
        in_attesa_ricambi: tickets.filter(t => t.status === 'in_attesa_ricambi').length,
        risolto: tickets.filter(t => t.status === 'risolto').length,
        chiuso: tickets.filter(t => t.status === 'chiuso').length,
      };
      
      // Channel breakdown
      const byChannel: Record<string, number> = {};
      tickets.forEach(t => {
        const channel = t.channel || 'web';
        byChannel[channel] = (byChannel[channel] || 0) + 1;
      });
      
      // Trend data (last 30 days)
      const openingTrend: { date: string; count: number }[] = [];
      const closingTrend: { date: string; count: number }[] = [];
      
      for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = format(date, 'yyyy-MM-dd');
        
        openingTrend.push({
          date: dateStr,
          count: tickets.filter(t => format(new Date(t.created_at), 'yyyy-MM-dd') === dateStr).length,
        });
        
        closingTrend.push({
          date: dateStr,
          count: tickets.filter(t => t.closed_at && format(new Date(t.closed_at), 'yyyy-MM-dd') === dateStr).length,
        });
      }
      
      return {
        totalOpen: openTickets.length,
        totalClosed: closedTickets.length,
        totalToday: tickets.filter(t => new Date(t.created_at) >= todayStart).length,
        totalThisWeek: tickets.filter(t => new Date(t.created_at) >= weekStart).length,
        totalThisMonth: tickets.filter(t => new Date(t.created_at) >= monthStart).length,
        
        slaCompliance,
        slaPending: ticketsWithSLA.filter(t => !t.sla_breached && openStatuses.includes(t.status)).length,
        slaBreached,
        avgResponseTime,
        avgResolutionTime,
        
        byPriority,
        byStatus,
        byChannel,
        
        openingTrend,
        closingTrend,
      } as TicketStats;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTechnicianStats(dateRange?: { from: Date; to: Date }) {
  const { currentCompany } = useCompanyContext();
  
  const from = dateRange?.from || subMonths(new Date(), 1);
  const to = dateRange?.to || new Date();
  
  return useQuery({
    queryKey: ['technician-stats', currentCompany?.id, from.toISOString(), to.toISOString()],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data: tickets, error } = await supabase
        .from('tickets')
        .select(`
          *,
          assignee:employees!assigned_to(id, first_name, last_name)
        `)
        .eq('company_id', currentCompany.id)
        .gte('created_at', from.toISOString())
        .lte('created_at', to.toISOString());
      
      if (error) throw error;
      
      // Group by technician
      const byTechnician: Record<string, {
        id: string;
        name: string;
        assigned: number;
        resolved: number;
        avgResolutionTime: number;
        slaCompliance: number;
      }> = {};
      
      tickets.forEach(ticket => {
        if (!ticket.assigned_to || !ticket.assignee) return;
        
        const techId = ticket.assigned_to;
        const techName = `${ticket.assignee.first_name} ${ticket.assignee.last_name}`;
        
        if (!byTechnician[techId]) {
          byTechnician[techId] = {
            id: techId,
            name: techName,
            assigned: 0,
            resolved: 0,
            avgResolutionTime: 0,
            slaCompliance: 0,
          };
        }
        
        byTechnician[techId].assigned++;
        
        if (ticket.resolved_at) {
          byTechnician[techId].resolved++;
        }
      });
      
      // Calculate averages
      Object.keys(byTechnician).forEach(techId => {
        const techTickets = tickets.filter(t => t.assigned_to === techId);
        const resolved = techTickets.filter(t => t.resolved_at);
        
        if (resolved.length > 0) {
          byTechnician[techId].avgResolutionTime = resolved.reduce((sum, t) => {
            return sum + differenceInHours(new Date(t.resolved_at!), new Date(t.created_at));
          }, 0) / resolved.length;
        }
        
        const withSLA = techTickets.filter(t => t.sla_due_at);
        const breached = withSLA.filter(t => t.sla_breached);
        byTechnician[techId].slaCompliance = withSLA.length > 0
          ? ((withSLA.length - breached.length) / withSLA.length) * 100
          : 100;
      });
      
      return Object.values(byTechnician).sort((a, b) => b.resolved - a.resolved);
    },
    enabled: !!currentCompany?.id,
  });
}

// Helper per formattare tempo
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.round(minutes)} min`;
  } else if (minutes < 1440) {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  } else {
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    return hours > 0 ? `${days}g ${hours}h` : `${days}g`;
  }
}

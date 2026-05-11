import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { useEffect, useCallback } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import {
  applyParentScheduleInheritance,
  deduplicateLogAndActivities,
  type ParentInfo,
} from "@/lib/technicianTicketsLogic";

// Cache keys for offline storage
const CACHED_TICKETS_KEY = 'tecnico_cached_tickets_v2';
const CACHED_TICKET_DETAIL_KEY = 'tecnico_cached_ticket_';

// Helper to get cached tickets
const getCachedTickets = (): TechnicianTicket[] | null => {
  try {
    const stored = localStorage.getItem(CACHED_TICKETS_KEY);
    if (stored) {
      const { data, timestamp } = JSON.parse(stored);
      // Cache valid for 24 hours
      if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('Error parsing cached tickets:', e);
  }
  return null;
};

// Helper to cache tickets
const cacheTickets = (tickets: TechnicianTicket[]) => {
  try {
    localStorage.setItem(CACHED_TICKETS_KEY, JSON.stringify({
      data: tickets,
      timestamp: Date.now(),
    }));
  } catch (e) {
    console.error('Error caching tickets:', e);
  }
};

// Helper to get cached single ticket
const getCachedTicket = (ticketId: string): TechnicianTicket | null => {
  try {
    const stored = localStorage.getItem(CACHED_TICKET_DETAIL_KEY + ticketId);
    if (stored) {
      const { data, timestamp } = JSON.parse(stored);
      // Cache valid for 24 hours
      if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('Error parsing cached ticket:', e);
  }
  return null;
};

// Helper to cache single ticket
const cacheTicket = (ticket: TechnicianTicket) => {
  try {
    localStorage.setItem(CACHED_TICKET_DETAIL_KEY + ticket.id, JSON.stringify({
      data: ticket,
      timestamp: Date.now(),
    }));
  } catch (e) {
    console.error('Error caching ticket:', e);
  }
};

export type TicketCategory = 'log' | 'attivita';

export interface TechnicianTicket {
  id: string;
  company_id: string;
  ticket_number: string;
  subject: string;
  description: string | null;
  priority: 'bassa' | 'media' | 'alta' | 'critica';
  status: string;
  ticket_type: string;
  ticket_category: TicketCategory;
  parent_ticket_id: string | null;
  created_at: string;
  opened_at: string;
  notes: string | null;
  contract_id: string | null;
  vehicle_id: string | null;
  // SLA fields
  response_due_at: string | null;
  resolution_due_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  // Scheduling fields
  scheduled_date: string | null;
  scheduled_time: string | null;
  scheduled_order: number | null;
  estimated_duration_minutes: number | null;
  appointment_confirmed: boolean | null;
  appointment_notes: string | null;
  schedule_inherited_from_parent?: boolean;
  // Signature automation fields
  billable: boolean | null;
  intervention_type: string | null;
  intervention_location: string | null;
  assigned_to: string | null;
  assigned_at?: string | null;
  client_location_id: string | null;
  client: {
    id: string;
    company_name: string;
    installation_address: string | null;
    phone: string | null;
    tech_contact_name: string | null;
    tech_contact_phone: string | null;
    admin_contact_name: string | null;
    admin_contact_phone: string | null;
  } | null;
  machine: {
    id: string;
    brand: string;
    model: string;
    serial_number: string | null;
    current_counter_bw: number | null;
    current_counter_color: number | null;
    last_reading_date: string | null;
    installation_address: string | null;
    installation_city: string | null;
  } | null;
  // For LOGs: count of child activities
  activity_count?: number;
  // For LOGs: child activities (optional)
  activities?: TechnicianTicket[];
  // Parent LOG info (for activities)
  parent_log?: {
    id: string;
    ticket_number: string;
    subject: string;
    status: string;
    scheduled_date?: string | null;
    scheduled_time?: string | null;
    appointment_confirmed?: boolean | null;
    appointment_notes?: string | null;
  } | null;
}

export function useTechnicianTickets() {
  const { session, loading: authLoading } = useAuthContext();
  const { data: employee } = useCurrentEmployee();

  const query = useQuery({
    queryKey: ["technician_tickets", employee?.id, session?.user?.id],
    queryFn: async () => {
      if (!navigator.onLine) {
        const cached = getCachedTickets();
        if (cached) {
          console.log('[useTechnicianTickets] Offline: returning cached tickets');
          return cached;
        }
        throw new Error("Offline e nessun dato in cache");
      }

      // Fetch LOGs and activities assigned to this technician.
      // Include LOGs because some workflows (es. installazioni dirette) assegnano il LOG
      // direttamente al tecnico senza creare un'attività intermedia.
      const { data: directTickets, error: directError } = await supabase
        .from("tickets")
        .select(`
          id,
          company_id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          ticket_type,
          ticket_category,
          parent_ticket_id,
          created_at,
          opened_at,
          vehicle_id,
          assigned_to,
          contract_id,
          notes,
          intervention_type,
          intervention_location,
          billable,
          client_location_id,
          response_due_at:sla_response_due_at,
          resolution_due_at:sla_due_at,
          first_response_at,
          resolved_at,
          closed_at,
          scheduled_date,
          scheduled_time,
          scheduled_order,
          estimated_duration_minutes,
          appointment_confirmed,
          appointment_notes,
          client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
        `)
        .eq("assigned_to", employee!.id)
        .in("ticket_category", ["attivita", "log"])
        .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"])
        .is("deleted_at", null)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true });

      if (directError) {
        const cached = getCachedTickets();
        if (cached) return cached;
        throw directError;
      }

      // Fetch tickets where assigned as secondary via ticket_assignments
      let allTickets = directTickets as unknown as TechnicianTicket[];

      try {
        const { data: assignments } = await supabase
          .from("ticket_assignments")
          .select("ticket_id")
          .eq("employee_id", employee!.id)
          .eq("role", "secondary");

        if (assignments && assignments.length > 0) {
          const assignedTicketIds = assignments.map(a => a.ticket_id);
          const directTicketIds = new Set(allTickets.map(t => t.id));
          const missingIds = assignedTicketIds.filter(id => !directTicketIds.has(id));

          if (missingIds.length > 0) {
            const { data: secondaryTickets } = await supabase
              .from("tickets")
              .select(`
                id, company_id, ticket_number, subject, description, priority, status,
                ticket_type, ticket_category, parent_ticket_id, created_at, opened_at, vehicle_id,
                assigned_to, contract_id, notes, intervention_type, billable, client_location_id,
                intervention_location,
                response_due_at:sla_response_due_at, resolution_due_at:sla_due_at, first_response_at, resolved_at, closed_at,
                scheduled_date, scheduled_time, scheduled_order, estimated_duration_minutes,
                appointment_confirmed, appointment_notes,
                client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone),
                machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
              `)
              .in("id", missingIds)
              .in("ticket_category", ["attivita", "log"])
              .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"])
              .is("deleted_at", null);

            if (secondaryTickets) {
              allTickets = [...allTickets, ...(secondaryTickets as unknown as TechnicianTicket[])];
            }
          }
        }
      } catch (err) {
        console.warn('[useTechnicianTickets] Failed to fetch secondary assignments:', err);
        // Continue with direct tickets only
      }

      const activityParentIds = [...new Set(
        allTickets
          .filter(t => t.ticket_category === 'attivita' && t.parent_ticket_id)
          .map(t => t.parent_ticket_id!)
      )];
      const parentMap = new Map<string, { id: string; ticket_number: string; subject: string; status: string; scheduled_date: string | null; scheduled_time: string | null; appointment_confirmed: boolean | null; appointment_notes: string | null }>();

      if (activityParentIds.length > 0) {
        const { data: parentLogs } = await supabase
          .from("tickets")
          .select("id, ticket_number, subject, status, scheduled_date, scheduled_time, appointment_confirmed, appointment_notes")
          .in("id", activityParentIds);

        if (parentLogs) {
          parentLogs.forEach(p => parentMap.set(p.id, p));
          allTickets = applyParentScheduleInheritance(
            allTickets as any,
            parentMap as unknown as Map<string, ParentInfo>,
          ) as TechnicianTicket[];
          // Restore subject/status on parent_log (the helper omits them for
          // typing simplicity; keep production payload identical).
          allTickets = allTickets.map((t) => {
            if (t.ticket_category === 'attivita' && t.parent_ticket_id) {
              const parent = parentMap.get(t.parent_ticket_id);
              if (parent && t.parent_log) {
                return {
                  ...t,
                  parent_log: {
                    ...t.parent_log,
                    subject: parent.subject,
                    status: parent.status,
                  },
                };
              }
            }
            return t;
          });
        }
      }

      // Deduplica LOG↔Attività: se il LOG ha un appuntamento e l'Attività no,
      // mostriamo il LOG pianificato; altrimenti mostriamo l'Attività operativa.
      allTickets = deduplicateLogAndActivities(
        allTickets as any,
        parentMap as unknown as Map<string, ParentInfo>,
      ) as TechnicianTicket[];

      cacheTickets(allTickets);
      return allTickets;
    },
    enabled: !authLoading && !!session?.access_token && !!employee?.id,
    placeholderData: () => {
      return getCachedTickets() || undefined;
    },
    retry: (failureCount) => {
      if (!navigator.onLine) return false;
      return failureCount < 3;
    },
  });

  return { ...query, isLoading: authLoading || query.isLoading };
}

export function useClosedTechnicianTickets(dateFrom: Date, dateTo: Date) {
  const { data: employee } = useCurrentEmployee();

  return useQuery({
    queryKey: ["technician_closed_tickets", employee?.id, dateFrom.toISOString(), dateTo.toISOString()],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          ticket_type,
          ticket_category,
          parent_ticket_id,
          created_at,
          opened_at,
          closed_at,
          resolved_at,
          client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
        `)
        .eq("assigned_to", employee!.id)
        .in("status", ["chiuso", "risolto"])
        .gte("closed_at", dateFrom.toISOString())
        .lte("closed_at", dateTo.toISOString())
        .order("closed_at", { ascending: false });

      if (error) throw error;
      let allTickets = (data ?? []) as unknown as TechnicianTicket[];
      // Deduplica LOG↔Attività: nascondi i LOG se esiste già la rispettiva
      // Attività figlia chiusa nella stessa lista.
      const activityParentIdsSet = new Set(
        allTickets
          .filter(t => t.ticket_category === 'attivita' && t.parent_ticket_id)
          .map(t => t.parent_ticket_id!)
      );
      if (activityParentIdsSet.size > 0) {
        allTickets = allTickets.filter(
          t => !(t.ticket_category === 'log' && activityParentIdsSet.has(t.id))
        );
      }
      return allTickets;
    },
    enabled: !!employee?.id,
  });
}

export function useTechnicianTicket(ticketId?: string) {
  const query = useQuery({
    queryKey: ["technician_ticket", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          company_id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          ticket_type,
          ticket_category,
          parent_ticket_id,
          created_at,
          opened_at,
          notes,
          contract_id,
          vehicle_id,
          response_due_at:sla_response_due_at,
          resolution_due_at:sla_due_at,
          first_response_at,
          resolved_at,
          closed_at,
          scheduled_date,
          scheduled_time,
          scheduled_order,
          estimated_duration_minutes,
          appointment_confirmed,
          appointment_notes,
          billable,
          intervention_type,
          intervention_location,
          assigned_to,
          client_location_id,
          client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone, admin_contact_name, admin_contact_phone),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
        `)
        .eq("id", ticketId!)
        .maybeSingle();

      if (error) {
        // If offline, try to return cached data
        if (!navigator.onLine && ticketId) {
          const cached = getCachedTicket(ticketId);
          if (cached) {
            console.log('Returning cached ticket (offline)');
            return cached;
          }
        }
        console.error("Error fetching ticket:", error);
        throw error;
      }
      
      let ticket = data as unknown as TechnicianTicket | null;
      
      // Enrich activity with parent LOG info
      if (ticket && ticket.ticket_category === 'attivita' && ticket.parent_ticket_id) {
        const { data: parentLog } = await supabase
          .from("tickets")
          .select("id, ticket_number, subject, status")
          .eq("id", ticket.parent_ticket_id)
          .maybeSingle();
        
        if (parentLog) {
          ticket = { ...ticket, parent_log: parentLog };
        }
      }
      
      // Cache the ticket for offline use
      if (ticket) {
        cacheTicket(ticket);
      }
      
      return ticket;
    },
    enabled: !!ticketId,
    // Use cached data as placeholder when offline
    placeholderData: () => {
      if (ticketId) {
        return getCachedTicket(ticketId) || undefined;
      }
      return undefined;
    },
    retry: (failureCount) => {
      if (!navigator.onLine) return false;
      return failureCount < 3;
    },
  });

  return query;
}

// Fetch activities for a specific LOG (for technician view)
export function useTechnicianActivities(logId?: string) {
  return useQuery({
    queryKey: ["technician_activities", logId],
    queryFn: async () => {
      if (!logId) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          ticket_type,
          ticket_category,
          parent_ticket_id,
          created_at,
          opened_at,
          closed_at,
          resolved_at,
          client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
        `)
        .eq("parent_ticket_id", logId)
        .eq("ticket_category", "attivita")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as TechnicianTicket[];
    },
    enabled: !!logId,
  });
}

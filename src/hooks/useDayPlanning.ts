import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { useGeocoding } from "./useGeocoding";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { format } from "date-fns";

export interface ScheduledTicket {
  id: string;
  ticket_number: string;
  subject: string;
  description: string | null;
  priority: string;
  status: string;
  intervention_type: string;
  scheduled_date: string;
  scheduled_time: string | null;
  scheduled_order: number | null;
  estimated_duration_minutes: number;
  appointment_confirmed: boolean;
  appointment_notes: string | null;
  client: {
    id: string;
    company_name: string;
    installation_address: string | null;
  } | null;
  machine: {
    id: string;
    brand: string;
    model: string;
  } | null;
  // Calculated fields for display
  coordinates?: { lat: number; lon: number };
  distance_from_previous_km?: number;
  travel_time_minutes?: number;
  estimated_start_time?: string;
  estimated_end_time?: string;
}

export interface DayStats {
  total_interventions: number;
  on_site_count: number;
  remote_count: number;
  total_km: number;
  total_travel_minutes: number;
  total_work_minutes: number;
}

export interface OptimizedRoute {
  order: string[];
  totalDistance: number;
  totalDuration: number;
  legs: {
    ticketId: string;
    distanceKm: number;
    durationMinutes: number;
  }[];
}

// Get scheduled tickets for a specific date
export function useScheduledTickets(date: Date) {
  const { data: employee } = useCurrentEmployee();
  const dateStr = format(date, "yyyy-MM-dd");

  return useQuery({
    queryKey: ["scheduled_tickets", employee?.id, dateStr],
    queryFn: async () => {
      if (!employee?.id) return [];

      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          intervention_type,
          scheduled_date,
          scheduled_time,
          scheduled_order,
          estimated_duration_minutes,
          appointment_confirmed,
          appointment_notes,
          client:clients(id, company_name, installation_address),
          machine:machines(id, brand, model)
        `)
        .eq("assigned_to", employee.id)
        .eq("scheduled_date", dateStr)
        .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"])
        .order("scheduled_order", { ascending: true, nullsFirst: false })
        .order("scheduled_time", { ascending: true, nullsFirst: false });

      if (error) throw error;
      return data as unknown as ScheduledTicket[];
    },
    enabled: !!employee?.id,
  });
}

// Get all unscheduled tickets
export function useUnscheduledTickets() {
  const { data: employee } = useCurrentEmployee();

  return useQuery({
    queryKey: ["unscheduled_tickets", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];

      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_number,
          subject,
          description,
          priority,
          status,
          intervention_type,
          client:clients(id, company_name, installation_address),
          machine:machines(id, brand, model)
        `)
        .eq("assigned_to", employee.id)
        .is("scheduled_date", null)
        .in("status", ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"])
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as unknown as ScheduledTicket[];
    },
    enabled: !!employee?.id,
  });
}

// Schedule a ticket (set appointment)
export function useScheduleTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      ticketId,
      scheduledDate,
      scheduledTime,
      interventionType,
      estimatedDuration,
      appointmentConfirmed,
      appointmentNotes,
    }: {
      ticketId: string;
      scheduledDate: string;
      scheduledTime?: string;
      interventionType: string;
      estimatedDuration: number;
      appointmentConfirmed?: boolean;
      appointmentNotes?: string;
    }) => {
      const { data, error } = await supabase
        .from("tickets")
        .update({
          scheduled_date: scheduledDate,
          scheduled_time: scheduledTime || null,
          intervention_type: interventionType,
          estimated_duration_minutes: estimatedDuration,
          appointment_confirmed: appointmentConfirmed || false,
          appointment_notes: appointmentNotes || null,
        })
        .eq("id", ticketId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["unscheduled_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_ticket"] });
    },
  });
}

// Update scheduled order for tickets
export function useUpdateScheduleOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ticketOrders: { ticketId: string; order: number }[]) => {
      // Update each ticket's scheduled_order
      const updates = ticketOrders.map(({ ticketId, order }) =>
        supabase
          .from("tickets")
          .update({ scheduled_order: order })
          .eq("id", ticketId)
      );

      await Promise.all(updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled_tickets"] });
    },
  });
}

// Optimize route for on-site tickets
export function useOptimizeRoute() {
  const { currentCompany } = useCompanyContext();
  const { geocodeAddress, optimizeRoute } = useGeocoding();

  return useMutation({
    mutationFn: async (tickets: ScheduledTicket[]): Promise<OptimizedRoute | null> => {
      // Filter only on-site tickets (exclude hotline/remote)
      const onSiteTickets = tickets.filter(
        t => t.intervention_type === "on_site" && t.client?.installation_address
      );

      if (onSiteTickets.length < 2) {
        // Not enough points to optimize
        return null;
      }

      // Get company HQ coordinates as origin
      let origin = { lat: 45.4642, lon: 9.19 }; // Default: Milan
      if (currentCompany?.sede_logistica_lat && currentCompany?.sede_logistica_lon) {
        origin = {
          lat: currentCompany.sede_logistica_lat,
          lon: currentCompany.sede_logistica_lon,
        };
      } else if (currentCompany?.address) {
        const geocoded = await geocodeAddress(currentCompany.address);
        if (geocoded) {
          origin = { lat: geocoded.lat, lon: geocoded.lon };
        }
      }

      // Geocode all ticket addresses
      const ticketCoords: { id: string; lat: number; lon: number }[] = [];
      for (const ticket of onSiteTickets) {
        if (ticket.client?.installation_address) {
          const coords = await geocodeAddress(ticket.client.installation_address);
          if (coords) {
            ticketCoords.push({
              id: ticket.id,
              lat: coords.lat,
              lon: coords.lon,
            });
          }
        }
      }

      if (ticketCoords.length < 2) return null;

      // Call Mapbox Optimization API
      const result = await optimizeRoute(origin, ticketCoords);
      if (!result) return null;

      return {
        order: result.order,
        totalDistance: result.totalDistance,
        totalDuration: result.totalDuration,
        legs: [], // Would need to calculate individual leg distances
      };
    },
  });
}

// Calculate day statistics
export function useDayStats(date: Date) {
  const { data: tickets } = useScheduledTickets(date);

  const stats: DayStats = {
    total_interventions: tickets?.length || 0,
    on_site_count: tickets?.filter(t => t.intervention_type === "on_site").length || 0,
    remote_count: tickets?.filter(t => t.intervention_type !== "on_site").length || 0,
    total_km: 0, // Calculated after optimization
    total_travel_minutes: 0,
    total_work_minutes: tickets?.reduce((acc, t) => acc + (t.estimated_duration_minutes || 60), 0) || 0,
  };

  return stats;
}

// Remove scheduled date from a ticket
export function useUnscheduleTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ticketId: string) => {
      const { error } = await supabase
        .from("tickets")
        .update({
          scheduled_date: null,
          scheduled_time: null,
          scheduled_order: null,
        })
        .eq("id", ticketId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["scheduled_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["unscheduled_tickets"] });
    },
  });
}

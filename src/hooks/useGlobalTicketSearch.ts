import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TechnicianTicket } from "./useTechnicianTickets";

/**
 * Ricerca globale ticket (LOG + Attività) per il tecnico.
 * Restituisce ticket NON necessariamente assegnati a lui, in sola lettura.
 * Si attiva solo con query >= 3 caratteri ed esclude gli id già presenti localmente.
 */
export function useGlobalTicketSearch(query: string, excludeIds: string[] = []) {
  const trimmed = query.trim();
  const enabled = trimmed.length >= 3 && navigator.onLine;

  return useQuery({
    queryKey: ["technician_global_search", trimmed],
    queryFn: async () => {
      const like = `%${trimmed}%`;
      // Cerca su numero ticket, oggetto e ragione sociale cliente.
      // Limitiamo a 30 risultati per performance.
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
          vehicle_id,
          assigned_to,
          contract_id,
          notes,
          intervention_type,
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
        .in("ticket_category", ["attivita", "log"])
        .is("deleted_at", null)
        .or(`ticket_number.ilike.${like},subject.ilike.${like}`)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) throw error;

      let results = (data ?? []) as unknown as TechnicianTicket[];

      // Ricerca aggiuntiva per ragione sociale cliente (join filter via ricerca client_id)
      const { data: clientMatches } = await supabase
        .from("clients")
        .select("id")
        .ilike("company_name", like)
        .limit(20);

      if (clientMatches && clientMatches.length > 0) {
        const clientIds = clientMatches.map(c => c.id);
        const { data: byClient } = await supabase
          .from("tickets")
          .select(`
            id, company_id, ticket_number, subject, description, priority, status,
            ticket_type, ticket_category, parent_ticket_id, created_at, opened_at, vehicle_id,
            assigned_to, contract_id, notes, intervention_type, billable, client_location_id,
            response_due_at:sla_response_due_at, resolution_due_at:sla_due_at, first_response_at, resolved_at, closed_at,
            scheduled_date, scheduled_time, scheduled_order, estimated_duration_minutes,
            appointment_confirmed, appointment_notes,
            client:clients(id, company_name, installation_address, phone, tech_contact_name, tech_contact_phone),
            machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city)
          `)
          .in("client_id", clientIds)
          .in("ticket_category", ["attivita", "log"])
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(30);

        if (byClient) {
          const seen = new Set(results.map(t => t.id));
          for (const t of byClient as unknown as TechnicianTicket[]) {
            if (!seen.has(t.id)) {
              results.push(t);
              seen.add(t.id);
            }
          }
        }
      }

      // Escludi ticket già nella lista locale
      const exclude = new Set(excludeIds);
      return results.filter(t => !exclude.has(t.id));
    },
    enabled,
    staleTime: 30_000,
  });
}
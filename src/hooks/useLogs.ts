import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import type { Ticket, CreateTicketData, TicketStatus } from "./useTickets";

export type TicketCategory = 'log' | 'attivita';

// Extended Ticket interface with category and hierarchy
export interface LogTicket extends Ticket {
  ticket_category: TicketCategory;
  parent_ticket_id: string | null;
  activities?: LogTicket[];
  parent_log?: LogTicket | null;
  activity_count?: number;
}

export interface CreateActivityData extends CreateTicketData {
  parent_ticket_id: string;
}

// Fetch all LOGs (parent tickets only)
export const useLogs = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["logs", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name),
          machine:machines(id, brand, model, serial_number, installation_address, installation_city, category),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("company_id", currentCompany.id)
        .eq("ticket_category", "log")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Get activity counts for each log (exclude auto-closure and system-closed)
      const logIds = data.map(log => log.id);
      if (logIds.length > 0) {
        const { data: counts, error: countError } = await supabase
          .from("tickets")
          .select("parent_ticket_id, status, activity_origin, closed_by_system")
          .eq("ticket_category", "attivita")
          .in("parent_ticket_id", logIds)
          .is("deleted_at", null)
          .neq("activity_origin", "auto_on_log_closure");

        if (!countError && counts) {
          const countMap = counts.reduce((acc, item) => {
            if (item.parent_ticket_id && !item.closed_by_system) {
              acc[item.parent_ticket_id] = (acc[item.parent_ticket_id] || 0) + 1;
            }
            return acc;
          }, {} as Record<string, number>);

          return data.map(log => ({
            ...log,
            activity_count: countMap[log.id] || 0,
          })) as LogTicket[];
        }
      }

      return data.map(log => ({ ...log, activity_count: 0 })) as LogTicket[];
    },
    enabled: !!currentCompany?.id,
  });
};

// Fetch single LOG with its activities
export const useLog = (logId: string | null) => {
  return useQuery({
    queryKey: ["log", logId],
    queryFn: async () => {
      if (!logId) return null;
      
      // Fetch the LOG
      const { data: log, error: logError } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name, tech_contact_name, tech_contact_phone, tech_contact_email, admin_contact_name, admin_contact_phone, admin_contact_email, installation_address),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date, installation_address, installation_city, category),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name),
          contract:contracts(id, contract_number, contract_type, carnet_hours_remaining)
        `)
        .eq("id", logId)
        .is("deleted_at", null)
        .single();

      if (logError) throw logError;

      // Fetch activities for this LOG
      const { data: activities, error: actError } = await supabase
        .from("tickets")
        .select(`
          *,
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("parent_ticket_id", logId)
        .eq("ticket_category", "attivita")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (actError) throw actError;

      return {
        ...log,
        activities: activities || [],
      } as LogTicket;
    },
    enabled: !!logId,
  });
};

// Fetch activities for a specific LOG
export const useActivitiesByLog = (logId: string | null) => {
  return useQuery({
    queryKey: ["activities", logId],
    queryFn: async () => {
      if (!logId) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("parent_ticket_id", logId)
        .eq("ticket_category", "attivita")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as LogTicket[];
    },
    enabled: !!logId,
  });
};

// Create a new LOG via RPC (atomic: LOG + initial activity)
export const useCreateLog = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (logData: CreateTicketData & {
      scheduled_date?: string;
      scheduled_time?: string;
      scheduled_end_time?: string;
      status?: string;
      vehicle_id?: string;
      intervention_type?: string;
      appointment_confirmed?: boolean;
      appointment_notes?: string;
    }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase.rpc("create_log_with_activity", {
        p_company_id: currentCompany.id,
        p_client_id: logData.client_id,
        p_machine_id: logData.machine_id || null,
        p_contract_id: logData.contract_id || null,
        p_ticket_type: logData.ticket_type || "guasto",
        p_priority: logData.priority || "normale",
        p_subject: logData.subject,
        p_description: logData.description || null,
        p_requester_name: logData.requester_name || null,
        p_requester_phone: logData.requester_phone || null,
        p_requester_email: logData.requester_email || null,
        p_assigned_to: logData.assigned_to || null,
        p_notes: logData.notes || null,
        p_client_location_id: logData.client_location_id || null,
        p_intervention_type: logData.intervention_type || null,
        p_scheduled_date: logData.scheduled_date || null,
        p_scheduled_time: logData.scheduled_time || null,
        p_scheduled_end_time: logData.scheduled_end_time || null,
        p_status: logData.status || "aperto",
        p_vehicle_id: logData.vehicle_id || null,
        p_appointment_confirmed: logData.appointment_confirmed ?? null,
        p_appointment_notes: logData.appointment_notes || null,
      } as any);

      if (error) throw error;
      
      // RPC returns JSONB with log_id, log_number, activity_id
      const result = data as any;
      
      // Fetch the full log for return
      const { data: logTicket, error: fetchError } = await supabase
        .from("tickets")
        .select("*")
        .eq("id", result.log_id)
        .single();
      
      if (fetchError) throw fetchError;
      return logTicket as LogTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast.success("LOG creato con successo (attività generata)");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del LOG");
      console.error(error);
    },
  });
};

// Create a new ATTIVITÀ under a LOG via RPC
export const useCreateActivity = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (activityData: CreateActivityData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      if (!activityData.parent_ticket_id) throw new Error("ID LOG padre richiesto");
      
      const { data, error } = await supabase.rpc("create_activity_from_log", {
        p_log_id: activityData.parent_ticket_id,
        p_company_id: currentCompany.id,
        p_subject: activityData.subject,
        p_description: activityData.description || null,
        p_assigned_to: activityData.assigned_to || null,
        p_ticket_type: activityData.ticket_type || null,
        p_priority: activityData.priority || null,
        p_notes: activityData.notes || null,
      } as any);

      if (error) throw error;
      
      const result = data as any;
      
      // Fetch the full activity for return
      const { data: activity, error: fetchError } = await supabase
        .from("tickets")
        .select("*")
        .eq("id", result.activity_id)
        .single();
      
      if (fetchError) throw fetchError;
      return activity as LogTicket;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["activities", variables.parent_ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["log", variables.parent_ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      toast.success("Attività creata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione dell'attività");
      console.error(error);
    },
  });
};

// Update LOG or Activity status (blocks direct closure of LOGs)
export const useUpdateLogStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TicketStatus }) => {
      // Check ticket category and current status
      const { data: ticket } = await supabase
        .from("tickets")
        .select("ticket_category, status")
        .eq("id", id)
        .single();

      if (ticket?.ticket_category === 'log' && (status === 'chiuso' || status === 'risolto')) {
        throw new Error("I LOG possono essere chiusi solo tramite il wizard di chiusura");
      }
      // Block reopening a closed LOG
      if (ticket?.ticket_category === 'log' && (ticket.status === 'chiuso' || ticket.status === 'risolto')) {
        throw new Error("Non è possibile riaprire un LOG già chiuso");
      }

      const { data, error } = await supabase
        .from("tickets")
        .update({ status })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as LogTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["log"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });
};

// Close activity with action via RPC
export const useCloseActivity = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      activity, 
      action, 
      notes,
      nextActivitySubject 
    }: { 
      activity: LogTicket; 
      action: "chiudi_log" | "da_ultimare";
      notes?: string;
      nextActivitySubject?: string;
    }) => {
      if (action === "chiudi_log" && activity.parent_ticket_id) {
        // Use close_activity_close_log RPC (atomic)
        const closureSessionId = crypto.randomUUID();
        const { data, error } = await supabase.rpc("close_activity_close_log", {
          p_activity_id: activity.id,
          p_notes: notes || null,
          p_closure_method: "otp",
          p_closure_session_id: closureSessionId,
        } as any);

        if (error) throw error;
        return { action: "chiudi_log", closedLogId: activity.parent_ticket_id, data };
      } else if (action === "da_ultimare") {
        // Use close_activity_continue RPC
        const { data, error } = await supabase.rpc("close_activity_continue", {
          p_activity_id: activity.id,
          p_notes: notes || null,
          p_next_subject: nextActivitySubject || "Completamento intervento",
        } as any);

        if (error) throw error;
        return { action: "da_ultimare", data };
      }

      return { action };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["log"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });

      if (result.action === "chiudi_log") {
        toast.success("Attività chiusa e LOG completato");
      } else {
        toast.success("Attività chiusa e nuova attività creata");
      }
    },
    onError: (error) => {
      toast.error("Errore nella chiusura dell'attività");
      console.error(error);
    },
  });
};

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type TicketPriority = "bassa" | "normale" | "alta" | "fermo_macchina";
export type TicketStatus = "aperto" | "assegnato" | "in_lavorazione" | "in_attesa_ricambi" | "risolto" | "chiuso";
export type TicketType = "guasto" | "manutenzione" | "installazione" | "ritiro" | "formazione" | "altro" | "consegna_toner" | "consulenza" | "richiesta_materiale";

export interface Ticket {
  id: string;
  company_id: string | null;
  ticket_number: string;
  client_id: string;
  machine_id: string | null;
  contract_id: string | null;
  ticket_type: TicketType;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  description: string | null;
  requester_name: string | null;
  requester_phone: string | null;
  requester_email: string | null;
  assigned_to: string | null;
  assigned_at: string | null;
  opened_at: string;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  sla_due_at: string | null;
  sla_breached: boolean;
  sla_response_due_at: string | null;
  sla_response_breached: boolean;
  intervention_type: string | null;
  intervention_notes: string | null;
  parts_used: Json;
  labor_hours: number;
  parts_cost: number;
  labor_cost: number;
  billable: boolean;
  billed: boolean;
  customer_signature: string | null;
  customer_signature_date: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  // Carnet fields
  carnet_hours_used: number;
  client_location_id?: string | null;
  carnet_transaction_id: string | null;
  client?: {
    id: string;
    company_name: string;
  } | null;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
  } | null;
  assignee?: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
  contract?: {
    id: string;
    contract_number: string;
    contract_type: string;
    carnet_hours_remaining: number;
  } | null;
}

export interface CreateTicketData {
  client_id: string;
  machine_id?: string | null;
  contract_id?: string | null;
  ticket_type?: TicketType;
  priority?: TicketPriority;
  subject: string;
  description?: string | null;
  requester_name?: string | null;
  requester_phone?: string | null;
  requester_email?: string | null;
  assigned_to?: string | null;
  notes?: string | null;
  carnet_hours_used?: number;
  client_location_id?: string | null;
}

export const useTickets = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["tickets", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name, business_sign),
          machine:machines(id, brand, model, serial_number),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("company_id", currentCompany.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useTicket = (id: string | null) => {
  return useQuery({
    queryKey: ["ticket", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name, tech_contact_name, tech_contact_phone, tech_contact_email, admin_contact_name, admin_contact_phone, admin_contact_email, decision_maker_name, decision_maker_phone, decision_maker_email),
          machine:machines(id, brand, model, serial_number, current_counter_bw, current_counter_color, last_reading_date),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("id", id)
        .is("deleted_at", null)
        .single();

      if (error) throw error;
      return data as Ticket;
    },
    enabled: !!id,
  });
};

export const useTicketsByClient = (clientId: string | null) => {
  return useQuery({
    queryKey: ["tickets", "client", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          machine:machines(id, brand, model, serial_number),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("client_id", clientId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!clientId,
  });
};

export const useTicketsByMachine = (machineId: string | null) => {
  return useQuery({
    queryKey: ["tickets", "machine", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("machine_id", machineId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!machineId,
  });
};

export const useOpenTickets = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["tickets", "open", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          *,
          client:clients(id, company_name),
          machine:machines(id, brand, model, serial_number),
          assignee:employees!tickets_assigned_to_fkey(id, first_name, last_name)
        `)
        .eq("company_id", currentCompany.id)
        .not("status", "in", '("risolto","chiuso")')
        .is("deleted_at", null)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateTicket = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (ticketData: CreateTicketData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const ticketNumber = ''; // Auto-generated by DB trigger: L-NNNNN-ANNO or A-NNNNN-ANNO
      
      const insertData = {
        company_id: currentCompany.id,
        ticket_number: ticketNumber,
        client_id: ticketData.client_id,
        machine_id: ticketData.machine_id || null,
        contract_id: ticketData.contract_id || null,
        ticket_type: ticketData.ticket_type || "guasto",
        priority: ticketData.priority || "normale",
        subject: ticketData.subject,
        description: ticketData.description || null,
        requester_name: ticketData.requester_name || null,
        requester_phone: ticketData.requester_phone || null,
        requester_email: ticketData.requester_email || null,
        assigned_to: ticketData.assigned_to || null,
        notes: ticketData.notes || null,
        carnet_hours_used: ticketData.carnet_hours_used || 0,
      };

      const { data, error } = await supabase
        .from("tickets")
        .insert([insertData])
        .select()
        .single();

      if (error) throw error;
      return data as Ticket;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Ticket creato con successo");
      
      // Trigger ticket notification email (fire and forget)
      supabase.functions.invoke('send-ticket-notification', {
        body: { ticketId: data.id, eventType: 'opened' }
      }).catch(err => console.error("Error sending ticket notification:", err));
    },
    onError: (error) => {
      toast.error("Errore nella creazione del ticket");
      console.error(error);
    },
  });
};

export const useUpdateTicket = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, client, machine, assignee, contract, ...ticketData }: Partial<Ticket> & { id: string }) => {
      // Fetch current ticket to track changes
      const { data: currentTicket } = await supabase
        .from("tickets")
        .select("subject, description, ticket_category, priority, status, assigned_to, machine_id, client_id, client_location_id, contract_id, intervention_type, ticket_type, notes")
        .eq("id", id)
        .single();

      if (!currentTicket) throw new Error("Ticket non trovato");

      // Track edit history for all modifiable fields
      const trackedFields = ['subject', 'description', 'priority', 'status', 'assigned_to', 'machine_id', 'client_id', 'client_location_id', 'contract_id', 'intervention_type', 'ticket_type', 'notes'];
      const { data: sessionData } = await supabase.auth.getUser();
      const userId = sessionData?.user?.id || null;
      const userEmail = sessionData?.user?.email || null;

      const historyEntries: { ticket_id: string; field_name: string; old_value: string | null; new_value: string | null; edited_by: string | null; edited_by_email: string | null }[] = [];
      for (const field of trackedFields) {
        if (field in ticketData) {
          const oldVal = (currentTicket as any)[field] ?? null;
          const newVal = (ticketData as any)[field] ?? null;
          if (oldVal !== newVal) {
            historyEntries.push({
              ticket_id: id,
              field_name: field,
              old_value: oldVal,
              new_value: newVal,
              edited_by: userId,
              edited_by_email: userEmail,
            });
          }
        }
      }

      if (historyEntries.length > 0) {
        await supabase.from("ticket_edit_history").insert(historyEntries);
      }

      const cascadeFields = ['machine_id', 'contract_id', 'priority', 'client_id', 'client_location_id', 'assigned_to', 'intervention_type', 'ticket_type'];
      const hasCascadeUpdate = cascadeFields.some(f => f in ticketData);

      if (currentTicket.ticket_category === 'log' && hasCascadeUpdate) {
        const cascadeUpdates: Record<string, unknown> = {};
        for (const field of cascadeFields) {
          if (field in ticketData) {
            cascadeUpdates[field] = (ticketData as any)[field];
          }
        }
        
        const nonCascadeData = { ...ticketData };
        cascadeFields.forEach(f => delete (nonCascadeData as any)[f]);
        
        if (Object.keys(nonCascadeData).length > 0) {
          const { error: ncError } = await supabase.from("tickets").update(nonCascadeData).eq("id", id);
          if (ncError) throw ncError;
        }
        
        const { error: rpcError } = await supabase.rpc("update_log_cascade", {
          p_log_id: id,
          p_updates: cascadeUpdates as any,
        } as any);

        if (rpcError) throw rpcError;

        const { data, error } = await supabase
          .from("tickets")
          .select("*")
          .eq("id", id)
          .single();
        if (error) throw error;
        return data as Ticket;
      } else {
        const updateData = { ...ticketData };
        const { data, error } = await supabase
          .from("tickets")
          .update(updateData)
          .eq("id", id)
          .select()
          .single();

        if (error) throw error;
        return data as Ticket;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["log"] });
      toast.success("Ticket aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del ticket");
      console.error(error);
    },
  });
};

export const useDeleteTicket = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Use delete_log_with_children RPC for soft delete
      const { data: ticket } = await supabase
        .from("tickets")
        .select("ticket_category, status")
        .eq("id", id)
        .single();

      if (ticket?.ticket_category === 'log') {
        // Soft delete for worked LOGs, hard delete for drafts
        const isWorked = ticket.status !== 'aperto' && ticket.status !== 'assegnato';
        const { error } = await supabase.rpc("delete_log_with_children", {
          p_log_id: id,
          p_reason: "Eliminato dall'utente",
          p_hard_delete: !isWorked,
        } as any);
        if (error) throw error;
      } else {
        // Direct delete for non-LOG tickets
        const { error } = await supabase.from("tickets").delete().eq("id", id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast.success("Ticket eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del ticket");
      console.error(error);
    },
  });
};

export const useAssignTicket = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId, employeeId }: { ticketId: string; employeeId: string }) => {
      const { data, error } = await supabase
        .from("tickets")
        .update({
          assigned_to: employeeId,
          assigned_at: new Date().toISOString(),
          status: "assegnato" as const,
        })
        .eq("id", ticketId)
        .select()
        .single();

      if (error) throw error;
      return data as Ticket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Ticket assegnato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'assegnazione del ticket");
      console.error(error);
    },
  });
};

export const useCloseTicket = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId, interventionNotes, carnetHoursUsed }: { 
      ticketId: string; 
      interventionNotes?: string;
      carnetHoursUsed?: number;
    }) => {
      const updateData: Record<string, unknown> = {
        status: "chiuso" as const,
        closed_at: new Date().toISOString(),
        resolved_at: new Date().toISOString(),
        intervention_notes: interventionNotes,
      };

      if (carnetHoursUsed !== undefined) {
        updateData.carnet_hours_used = carnetHoursUsed;
      }

      const { data, error } = await supabase
        .from("tickets")
        .update(updateData)
        .eq("id", ticketId)
        .select()
        .single();

      if (error) throw error;
      return data as Ticket;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      queryClient.invalidateQueries({ queryKey: ["carnet_transactions"] });
      queryClient.invalidateQueries({ queryKey: ["carnet_balance"] });
      toast.success("Ticket chiuso con successo");
      
      // Trigger ticket notification email (fire and forget)
      supabase.functions.invoke('send-ticket-notification', {
        body: { ticketId: data.id, eventType: 'closed' }
      }).catch(err => console.error("Error sending ticket notification:", err));
    },
    onError: (error) => {
      toast.error("Errore nella chiusura del ticket");
      console.error(error);
    },
  });
};

export const useCloseTicketWithCarnet = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ 
      ticketId, 
      contractId,
      interventionNotes, 
      carnetHoursUsed,
      calloutMinutes = 0,
    }: { 
      ticketId: string; 
      contractId: string;
      interventionNotes?: string;
      carnetHoursUsed: number;
      calloutMinutes?: number;
    }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const calloutHours = Math.round((calloutMinutes / 60) * 100) / 100;
      const totalHoursToDeduct = carnetHoursUsed + calloutHours;

      const { data: contract, error: contractError } = await supabase
        .from("contracts")
        .select("carnet_hours_remaining")
        .eq("id", contractId)
        .single();

      if (contractError) throw contractError;

      if (totalHoursToDeduct > (contract.carnet_hours_remaining || 0)) {
        throw new Error(`Ore insufficienti nel carnet. Disponibili: ${contract.carnet_hours_remaining}h, richieste: ${totalHoursToDeduct}h`);
      }

      let transactionDesc = `Ticket chiuso - ${carnetHoursUsed}h lavoro`;
      if (calloutMinutes > 0) {
        transactionDesc += ` + ${calloutMinutes} min diritto chiamata (${calloutHours}h)`;
      }

      const { data: transaction, error: transactionError } = await supabase
        .from("carnet_transactions")
        .insert([{
          contract_id: contractId,
          transaction_type: "usage",
          hours: -totalHoursToDeduct,
          ticket_id: ticketId,
          description: transactionDesc,
          company_id: currentCompany.id,
        }])
        .select()
        .single();

      if (transactionError) throw transactionError;

      const newRemaining = (contract.carnet_hours_remaining || 0) - totalHoursToDeduct;
      const { error: updateContractError } = await supabase
        .from("contracts")
        .update({ carnet_hours_remaining: newRemaining })
        .eq("id", contractId);

      if (updateContractError) throw updateContractError;

      const { data, error } = await supabase
        .from("tickets")
        .update({
          status: "chiuso" as const,
          closed_at: new Date().toISOString(),
          resolved_at: new Date().toISOString(),
          intervention_notes: interventionNotes,
          carnet_hours_used: totalHoursToDeduct,
          carnet_transaction_id: transaction.id,
          callout_minutes_carnet: calloutMinutes,
        } as any)
        .eq("id", ticketId)
        .select()
        .single();

      if (error) throw error;
      return data as Ticket;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      queryClient.invalidateQueries({ queryKey: ["carnet_transactions"] });
      queryClient.invalidateQueries({ queryKey: ["carnet_balance"] });
      toast.success("Ticket chiuso con scalatura carnet");
      
      supabase.functions.invoke('send-ticket-notification', {
        body: { ticketId: data.id, eventType: 'closed' }
      }).catch(err => console.error("Error sending ticket notification:", err));
    },
    onError: (error) => {
      toast.error("Errore nella chiusura del ticket");
      console.error(error);
    },
  });
};

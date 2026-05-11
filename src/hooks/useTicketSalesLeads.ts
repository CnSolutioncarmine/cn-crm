import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface TicketSalesLead {
  id: string;
  ticket_id: string;
  client_id: string | null;
  company_id: string;
  machine_id: string | null;
  created_by: string;
  lead_type: string;
  title: string;
  description: string | null;
  estimated_value: number | null;
  urgency: string;
  status: string;
  opportunity_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSalesLeadInput {
  ticket_id: string;
  client_id?: string | null;
  company_id: string;
  machine_id?: string | null;
  lead_type: string;
  title: string;
  description?: string;
  estimated_value?: number | null;
  urgency: string;
}

export function useTicketSalesLeads(ticketId?: string) {
  return useQuery({
    queryKey: ["ticket-sales-leads", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_sales_leads")
        .select("*")
        .eq("ticket_id", ticketId!)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as TicketSalesLead[];
    },
    enabled: !!ticketId,
  });
}

export function useAllSalesLeads(filters?: {
  status?: string;
  urgency?: string;
  lead_type?: string;
}) {
  return useQuery({
    queryKey: ["all-sales-leads", filters],
    queryFn: async () => {
      let query = supabase
        .from("ticket_sales_leads")
        .select(`
          *,
          tickets:ticket_id (id, ticket_number, subject),
          clients:client_id (id, company_name),
          machines:machine_id (id, serial_number, model)
        `)
        .order("created_at", { ascending: false });

      if (filters?.status && filters.status !== "all") {
        query = query.eq("status", filters.status);
      }
      if (filters?.urgency && filters.urgency !== "all") {
        query = query.eq("urgency", filters.urgency);
      }
      if (filters?.lead_type && filters.lead_type !== "all") {
        query = query.eq("lead_type", filters.lead_type);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

export function useCreateSalesLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateSalesLeadInput) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Utente non autenticato");

      const { data, error } = await supabase
        .from("ticket_sales_leads")
        .insert({
          ...input,
          created_by: user.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ticket-sales-leads", data.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["all-sales-leads"] });
      toast({ title: "Segnalazione creata", description: "La segnalazione commerciale è stata salvata." });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useUpdateSalesLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; status?: string; notes?: string; opportunity_id?: string }) => {
      const { data, error } = await supabase
        .from("ticket_sales_leads")
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ticket-sales-leads", data.ticket_id] });
      queryClient.invalidateQueries({ queryKey: ["all-sales-leads"] });
      toast({ title: "Segnalazione aggiornata" });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useDeleteSalesLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ticketId }: { id: string; ticketId: string }) => {
      const { error } = await supabase
        .from("ticket_sales_leads")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { ticketId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ticket-sales-leads", data.ticketId] });
      queryClient.invalidateQueries({ queryKey: ["all-sales-leads"] });
      toast({ title: "Segnalazione eliminata" });
    },
    onError: (error: Error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

export function useConvertLeadToOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      lead_id: string;
      pipeline_id: string;
      title: string;
      estimated_value?: number | null;
      client_id?: string | null;
      description?: string | null;
      probability?: number;
      company_id: string;
    }) => {
      // Get first stage of the pipeline
      const { data: stages, error: stagesError } = await supabase
        .from("pipeline_stages")
        .select("id")
        .eq("pipeline_id", input.pipeline_id)
        .order("position", { ascending: true })
        .limit(1);

      if (stagesError) throw stagesError;
      const firstStageId = stages?.[0]?.id;
      if (!firstStageId) throw new Error("Pipeline senza stage configurati");

      // Get max position in stage
      const { data: maxPos } = await supabase
        .from("sales_opportunities")
        .select("position")
        .eq("pipeline_id", input.pipeline_id)
        .eq("stage_id", firstStageId)
        .order("position", { ascending: false })
        .limit(1);

      // Create opportunity
      const { data: opportunity, error: oppError } = await supabase
        .from("sales_opportunities")
        .insert({
          title: input.title,
          pipeline_id: input.pipeline_id,
          company_id: input.company_id,
          stage_id: firstStageId,
          position: (maxPos?.[0]?.position ?? -1) + 1,
          client_id: input.client_id,
          description: input.description,
          estimated_value: input.estimated_value,
          probability: input.probability ?? 50,
          source: "segnalazione_tecnico",
        })
        .select()
        .single();

      if (oppError) throw oppError;

      // Update lead status
      const { error: leadError } = await supabase
        .from("ticket_sales_leads")
        .update({
          status: "convertita",
          opportunity_id: opportunity.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.lead_id);

      if (leadError) throw leadError;

      return opportunity;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-sales-leads"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-sales-leads"] });
      queryClient.invalidateQueries({ queryKey: ["opportunities"] });
      toast({ title: "Segnalazione convertita", description: "L'opportunità è stata creata nella pipeline." });
    },
    onError: (error: Error) => {
      toast({ title: "Errore nella conversione", description: error.message, variant: "destructive" });
    },
  });
}

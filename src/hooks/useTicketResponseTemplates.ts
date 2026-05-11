import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface TicketResponseTemplate {
  id: string;
  company_id: string | null;
  name: string;
  category: string;
  content: string;
  shortcut: string | null;
  is_active: boolean;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export function useTicketResponseTemplates() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ticket-response-templates", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("ticket_response_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("usage_count", { ascending: false });

      if (error) throw error;
      return data as TicketResponseTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateTicketResponseTemplate() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (template: Omit<TicketResponseTemplate, "id" | "created_at" | "updated_at" | "usage_count">) => {
      const { data, error } = await supabase
        .from("ticket_response_templates")
        .insert({ ...template, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-response-templates"] });
      toast.success("Template creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del template");
      console.error(error);
    },
  });
}

export function useUpdateTicketResponseTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<TicketResponseTemplate> & { id: string }) => {
      const { data, error } = await supabase
        .from("ticket_response_templates")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-response-templates"] });
      toast.success("Template aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del template");
      console.error(error);
    },
  });
}

export function useDeleteTicketResponseTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ticket_response_templates")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-response-templates"] });
      toast.success("Template eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del template");
      console.error(error);
    },
  });
}

export function useIncrementTemplateUsage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data: current } = await supabase
        .from("ticket_response_templates")
        .select("usage_count")
        .eq("id", id)
        .single();

      const { error } = await supabase
        .from("ticket_response_templates")
        .update({ usage_count: (current?.usage_count || 0) + 1 })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket-response-templates"] });
    },
  });
}

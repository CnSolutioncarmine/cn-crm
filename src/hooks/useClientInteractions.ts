import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type InteractionType = 'call' | 'email' | 'meeting' | 'note' | 'visit';

export interface ClientInteraction {
  id: string;
  client_id: string;
  company_id: string;
  user_id: string;
  interaction_type: InteractionType;
  subject: string;
  description: string | null;
  outcome: string | null;
  duration_minutes: number | null;
  scheduled_at: string | null;
  completed_at: string | null;
  contact_id: string | null;
  created_at: string;
}

export interface CreateInteractionData {
  client_id: string;
  interaction_type: InteractionType;
  subject: string;
  description?: string;
  outcome?: string;
  duration_minutes?: number;
  scheduled_at?: string;
  completed_at?: string;
  contact_id?: string;
}

export const useClientInteractions = (clientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-interactions", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from('client_interactions' as any)
        .select(`
          *,
          client_contacts(first_name, last_name)
        `)
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data as unknown as (ClientInteraction & { client_contacts?: { first_name: string; last_name: string } | null })[]) || [];
    },
    enabled: !!clientId,
  });
};

export const useCreateClientInteraction = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (interactionData: CreateInteractionData) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Utente non autenticato");
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data, error } = await supabase
        .from('client_interactions' as any)
        .insert({
          ...interactionData,
          company_id: currentCompany.id,
          user_id: user.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientInteraction;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-interactions", variables.client_id] });
      queryClient.invalidateQueries({ queryKey: ["crm-stats"] });
      toast.success("Interazione registrata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella registrazione dell'interazione");
      console.error(error);
    },
  });
};

export const useDeleteClientInteraction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, clientId }: { id: string; clientId: string }) => {
      const { error } = await supabase
        .from('client_interactions' as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ["client-interactions", clientId] });
      toast.success("Interazione eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione dell'interazione");
      console.error(error);
    },
  });
};

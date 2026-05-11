import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ClientTag {
  id: string;
  company_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface ClientTagAssignment {
  client_id: string;
  tag_id: string;
  created_at: string;
}

export const useClientTags = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["client-tags", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from('client_tags' as any)
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("name", { ascending: true });

      if (error) throw error;
      return (data as unknown as ClientTag[]) || [];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useClientTagAssignments = (clientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-tag-assignments", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from('client_tag_assignments' as any)
        .select(`
          *,
          client_tags(id, name, color)
        `)
        .eq("client_id", clientId);

      if (error) throw error;
      return (data as unknown as (ClientTagAssignment & { client_tags: ClientTag })[]) || [];
    },
    enabled: !!clientId,
  });
};

export const useCreateClientTag = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ name, color }: { name: string; color: string }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data, error } = await supabase
        .from('client_tags' as any)
        .insert({ name, color, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientTag;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tags"] });
      toast.success("Tag creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del tag");
      console.error(error);
    },
  });
};

export const useDeleteClientTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase
        .from('client_tags' as any)
        .delete()
        .eq("id", tagId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tags"] });
      queryClient.invalidateQueries({ queryKey: ["client-tag-assignments"] });
      toast.success("Tag eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del tag");
      console.error(error);
    },
  });
};

export const useAssignTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientId, tagId }: { clientId: string; tagId: string }) => {
      const { error } = await supabase
        .from('client_tag_assignments' as any)
        .insert({ client_id: clientId, tag_id: tagId });
      if (error) throw error;
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ["client-tag-assignments", clientId] });
      toast.success("Tag assegnato");
    },
    onError: (error) => {
      toast.error("Errore nell'assegnazione del tag");
      console.error(error);
    },
  });
};

export const useUnassignTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ clientId, tagId }: { clientId: string; tagId: string }) => {
      const { error } = await supabase
        .from('client_tag_assignments' as any)
        .delete()
        .eq("client_id", clientId)
        .eq("tag_id", tagId);
      if (error) throw error;
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ["client-tag-assignments", clientId] });
      toast.success("Tag rimosso");
    },
    onError: (error) => {
      toast.error("Errore nella rimozione del tag");
      console.error(error);
    },
  });
};

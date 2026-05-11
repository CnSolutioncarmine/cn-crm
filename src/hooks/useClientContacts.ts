import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ClientContact {
  id: string;
  client_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  role: string | null;
  department: string | null;
  is_primary: boolean;
  notes: string | null;
  location_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateClientContactData {
  client_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  mobile?: string;
  role?: string;
  department?: string;
  is_primary?: boolean;
  notes?: string;
  location_id?: string;
}

export const useClientContacts = (clientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-contacts", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      
      const { data, error } = await supabase
        .from('client_contacts' as any)
        .select("*")
        .eq("client_id", clientId)
        .order("is_primary", { ascending: false })
        .order("first_name", { ascending: true });

      if (error) throw error;
      return (data as unknown as ClientContact[]) || [];
    },
    enabled: !!clientId,
  });
};

// Hook per referenti di una sede specifica
export const useLocationContacts = (locationId: string | null | undefined) => {
  return useQuery({
    queryKey: ["location-contacts", locationId],
    queryFn: async () => {
      if (!locationId) return [];
      
      const { data, error } = await supabase
        .from("client_contacts")
        .select("*")
        .eq("location_id", locationId)
        .order("is_primary", { ascending: false })
        .order("first_name", { ascending: true });

      if (error) throw error;
      return (data as unknown as ClientContact[]) || [];
    },
    enabled: !!locationId,
  });
};

export const useCreateClientContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (contactData: CreateClientContactData) => {
      const { data, error } = await supabase
        .from('client_contacts' as any)
        .insert(contactData)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientContact;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-contacts", variables.client_id] });
      if (variables.location_id) {
        queryClient.invalidateQueries({ queryKey: ["location-contacts", variables.location_id] });
      }
      toast.success("Contatto aggiunto con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiunta del contatto");
      console.error(error);
    },
  });
};

export const useUpdateClientContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...contactData }: Partial<ClientContact> & { id: string }) => {
      const { data, error } = await supabase
        .from('client_contacts' as any)
        .update(contactData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as ClientContact;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["client-contacts", data.client_id] });
      queryClient.invalidateQueries({ queryKey: ["location-contacts"] });
      toast.success("Contatto aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del contatto");
      console.error(error);
    },
  });
};

export const useDeleteClientContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, clientId }: { id: string; clientId: string }) => {
      const { error } = await supabase
        .from('client_contacts' as any)
        .delete()
        .eq("id", id);
      if (error) throw error;
      return clientId;
    },
    onSuccess: (clientId) => {
      queryClient.invalidateQueries({ queryKey: ["client-contacts", clientId] });
      queryClient.invalidateQueries({ queryKey: ["location-contacts"] });
      toast.success("Contatto eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del contatto");
      console.error(error);
    },
  });
};

// Assegna un contatto esistente a una sede
export const useAssignContactToLocation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contactId, locationId, clientId }: { contactId: string; locationId: string; clientId: string }) => {
      const { data, error } = await supabase
        .from("client_contacts")
        .update({ location_id: locationId })
        .eq("id", contactId)
        .select()
        .single();

      if (error) throw error;
      return { contact: data as unknown as ClientContact, locationId, clientId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["location-contacts", result.locationId] });
      queryClient.invalidateQueries({ queryKey: ["client-contacts", result.clientId] });
      toast.success("Referente assegnato alla sede");
    },
    onError: (error) => {
      toast.error("Errore nell'assegnazione del referente");
      console.error(error);
    },
  });
};

// Rimuove l'associazione contatto-sede
export const useRemoveContactFromLocation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contactId, locationId, clientId }: { contactId: string; locationId: string; clientId: string }) => {
      const { data, error } = await supabase
        .from("client_contacts")
        .update({ location_id: null })
        .eq("id", contactId)
        .select()
        .single();

      if (error) throw error;
      return { contact: data, locationId, clientId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["location-contacts", result.locationId] });
      queryClient.invalidateQueries({ queryKey: ["client-contacts", result.clientId] });
      toast.success("Referente rimosso dalla sede");
    },
    onError: (error) => {
      toast.error("Errore nella rimozione del referente");
      console.error(error);
    },
  });
};

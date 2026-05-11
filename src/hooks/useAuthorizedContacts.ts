import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface AuthorizedContact {
  id: string;
  contract_id: string | null;
  machine_id: string | null;
  company_id: string | null;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  authorization_type: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useAuthorizedContacts(entityId: string | null, entityType: 'machine' | 'contract') {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['authorized-contacts', entityType, entityId];

  const { data: contacts = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!entityId) return [];
      let query = supabase.from('contract_authorized_contacts').select('*');
      if (entityType === 'machine') query = query.eq('machine_id', entityId);
      else query = query.eq('contract_id', entityId);
      const { data, error } = await query.order('name');
      if (error) throw error;
      return data as AuthorizedContact[];
    },
    enabled: !!entityId,
  });

  const createMutation = useMutation({
    mutationFn: async (contact: Partial<AuthorizedContact>) => {
      const payload = {
        ...contact,
        company_id: currentCompany?.id,
        ...(entityType === 'machine' ? { machine_id: entityId } : { contract_id: entityId }),
      };
      const { data, error } = await supabase.from('contract_authorized_contacts').insert(payload as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Referente aggiunto');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...values }: Partial<AuthorizedContact> & { id: string }) => {
      const { data, error } = await supabase.from('contract_authorized_contacts').update(values).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Referente aggiornato');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('contract_authorized_contacts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Referente eliminato');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    contacts, isLoading,
    createContact: createMutation.mutate,
    updateContact: updateMutation.mutate,
    deleteContact: deleteMutation.mutate,
    isCreating: createMutation.isPending,
  };
}

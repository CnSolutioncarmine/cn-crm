import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface AuthorizedTechnician {
  id: string;
  company_id: string | null;
  technician_type: string;
  name: string;
  company_name: string | null;
  scope: string | null;
  role: string | null;
  start_date: string | null;
  end_date: string | null;
  mfa_enabled: boolean;
  is_active: boolean;
  perimeter: string | null;
  privilege_level: string | null;
  created_at: string;
  updated_at: string;
}

export function useAuthorizedTechnicians() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['authorized-technicians', currentCompany?.id];

  const { data: technicians = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from('authorized_technicians')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('name');
      if (error) throw error;
      return data as AuthorizedTechnician[];
    },
    enabled: !!currentCompany?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (tech: Partial<AuthorizedTechnician>) => {
      const { data, error } = await supabase.from('authorized_technicians').insert({ ...tech, company_id: currentCompany?.id } as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Tecnico aggiunto');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...values }: Partial<AuthorizedTechnician> & { id: string }) => {
      const { data, error } = await supabase.from('authorized_technicians').update(values).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Tecnico aggiornato');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('authorized_technicians').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Tecnico eliminato');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return {
    technicians, isLoading,
    createTechnician: createMutation.mutate,
    updateTechnician: updateMutation.mutate,
    deleteTechnician: deleteMutation.mutate,
    isCreating: createMutation.isPending,
  };
}

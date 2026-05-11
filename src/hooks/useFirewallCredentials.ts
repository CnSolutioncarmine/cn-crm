import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type FirewallAccessType = 'a1_admin_cn' | 'a2_admin_tech' | 'a3_admin_client' | 'a4_readonly_client';

export interface FirewallCredential {
  id: string;
  machine_id: string;
  company_id: string | null;
  access_type: FirewallAccessType;
  username: string;
  password: string;
  ip_restriction: string | null;
  mfa_enabled: boolean;
  custody_method: string | null;
  technician_name: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export const ACCESS_TYPE_LABELS: Record<FirewallAccessType, { label: string; description: string; autoPassword: boolean }> = {
  a1_admin_cn: { label: 'A1 — Admin CN Solution', description: 'Account amministratore nominativo CN Solution', autoPassword: false },
  a2_admin_tech: { label: 'A2 — Admin Tecnico', description: 'Account amministratore tecnico con MFA', autoPassword: false },
  a3_admin_client: { label: 'A3 — Admin Cliente', description: 'Account break-glass cliente (busta chiusa)', autoPassword: true },
  a4_readonly_client: { label: 'A4 — Cliente Sola Visualizzazione', description: 'Account read-only per il cliente', autoPassword: true },
};

export function generateSecurePassword(length = 16): string {
  const charset = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, b => charset[b % charset.length]).join('');
}

export function useFirewallCredentials(machineId: string | null) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['firewall-credentials', machineId];

  const { data: credentials = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from('firewall_access_credentials')
        .select('*')
        .eq('machine_id', machineId)
        .order('access_type');
      if (error) throw error;
      return data as FirewallCredential[];
    },
    enabled: !!machineId,
  });

  const upsertMutation = useMutation({
    mutationFn: async (cred: Partial<FirewallCredential> & { machine_id: string; access_type: FirewallAccessType }) => {
      const payload = { ...cred, company_id: currentCompany?.id, updated_at: new Date().toISOString() };
      if (cred.id) {
        const { data, error } = await supabase.from('firewall_access_credentials').update(payload).eq('id', cred.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const { data, error } = await supabase.from('firewall_access_credentials').insert(payload).select().single();
        if (error) throw error;
        return data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Credenziale salvata');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('firewall_access_credentials').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Credenziale eliminata');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return { credentials, isLoading, upsertCredential: upsertMutation.mutate, deleteCredential: deleteMutation.mutate, isSaving: upsertMutation.isPending };
}

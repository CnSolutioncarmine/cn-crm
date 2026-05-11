import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface FirewallChecklistItem {
  id: string;
  contract_id: string;
  company_id: string | null;
  checklist_type: string;
  item_label: string;
  item_description: string | null;
  result: string;
  notes: string | null;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
}

export const CHECKLIST_ATTIVAZIONE_ITEMS = [
  'Accesso firewall verificato',
  'Regole firewall validate',
  'VPN configurata e testata',
  'Backup configurazione eseguito',
  'Aggiornamento firmware verificato',
  'Log di sistema attivi',
  'Monitoraggio remoto attivo',
  'Credenziali consegnate al cliente',
  'Policy di sicurezza applicate',
  'Test connettività completato',
];

export const CHECKLIST_VERIFICA_ANNUALE = [
  'Firmware aggiornato',
  'Regole firewall revisionate',
  'Log anomalie verificati',
  'Backup configurazione aggiornato',
  'Licenze in corso di validità',
  'VPN funzionanti',
  'Report sicurezza generato',
  'Credenziali cliente ancora valide',
];

export const CHECKLIST_CHIUSURA = [
  'Accessi CN Solution revocati',
  'Accessi tecnici revocati',
  'VPN dismesse',
  'Tool monitoraggio rimossi',
  'Backup finale configurazione',
  'Configurazione cliente consegnata',
  'Ticket aperti chiusi',
  'Log archiviati',
];

export function useFirewallChecklist(contractId: string | null) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const queryKey = ['firewall-checklist', contractId];

  const { data: items = [], isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!contractId) return [];
      const { data, error } = await supabase
        .from('firewall_checklist_items')
        .select('*')
        .eq('contract_id', contractId)
        .order('created_at');
      if (error) throw error;
      return data as FirewallChecklistItem[];
    },
    enabled: !!contractId,
  });

  const initChecklistMutation = useMutation({
    mutationFn: async (type: string) => {
      const templates = type === 'attivazione' ? CHECKLIST_ATTIVAZIONE_ITEMS : type === 'verifica_annuale' ? CHECKLIST_VERIFICA_ANNUALE : CHECKLIST_CHIUSURA;
      const rows = templates.map(label => ({
        contract_id: contractId!,
        company_id: currentCompany?.id,
        checklist_type: type,
        item_label: label,
        result: 'na',
      }));
      const { error } = await supabase.from('firewall_checklist_items').insert(rows as any);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Checklist inizializzata');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ id, ...values }: { id: string; result?: string; notes?: string; verified_at?: string; verified_by?: string }) => {
      const { error } = await supabase.from('firewall_checklist_items').update(values).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (e: Error) => toast.error(e.message),
  });

  return { items, isLoading, initChecklist: initChecklistMutation.mutate, updateItem: updateItemMutation.mutate };
}
